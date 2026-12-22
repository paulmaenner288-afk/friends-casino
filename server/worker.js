// Friends Casino – Ranglisten-Server als Cloudflare Worker mit D1-Datenbank.
//
// Einrichtung (einmalig, alles im Cloudflare-Dashboard):
//   1. Workers & Pages → D1 → Datenbank „friends-casino“ anlegen.
//   2. Workers & Pages → Worker „friends-casino“ anlegen, diesen Code einfügen, „Deploy“.
//   3. Worker → Settings → Bindings → D1-Datenbank mit dem Namen  DB  verbinden.
// Die Tabelle legt der Worker beim ersten Aufruf selbst an.
//
// API (dieselbe wie server/dev-server.rb):
//   GET  /api/board               → { players: [{ id, name, chips, info, updated }], now }
//   PUT  /api/player/:id          Header X-Token, Body { name, chips, info, save }
//                                 → 200 | 400 | 403 (falsches Token) | 409 (Name vergeben)
//   GET  /api/player/:id          Header X-Token → { name, save }  (Gerätewechsel)
//   GET  /api/ping                → { ok: true }
//   GET  /api/friends?ids=a,b,c   → { players: [...] }  (öffentliche Daten der Freunde, max. 60)
//   GET  /api/duels               Header X-Player + X-Token → { duels: [...] }  (eigene Slot-Duelle)
//   POST /api/duel                Header X-Player + X-Token, Body { to, machine, bet, spins, score }
//   PUT  /api/duel/:id            Header X-Player + X-Token, Body { score } oder { decline: true }
//                                 Die Punkte des Herausforderers sieht der Gegner erst nach seinem Zug.
//   GET  /api/admin               → { set: true|false }  (ist ein Admin-Passwort festgelegt?)
//   POST /api/admin               Body { password } → { ok: true } | 403 | 503 (noch kein Passwort)
//   POST /api/admin/setup         Header X-Player + X-Token, Body { password }: legt das Passwort einmalig fest
//                                 (409, wenn schon eins existiert). Gespeichert wird nur Salz + PBKDF2-Hash.
//   POST /api/admin/send          Header X-Player + X-Token, Body { password, id, to, amount, message }:
//                                 Chips an einen Spieler senden – nur der Besitzer des Admin-Passworts.
//                                 Legt ein Geschenk an (id „p-…“), der Empfänger löst es beim nächsten Öffnen ein.
//   GET  /api/admin/sent          Header X-Player + X-Token (nur Besitzer) → { sent: [...] }  zuletzt gesendet
//
// Freundschaften (alle mit Header X-Player + X-Token):
//   GET    /api/friendships          → { friends: [ids], incoming: [{ id, name, created }], outgoing: [...] }
//   POST   /api/friendships          Body { to, code? } → { status: 'pending' | 'friends' }
//                                    code = Einladungscode aus dem Freundes-Link → sofort befreundet.
//                                    Hat „to“ mich schon angefragt, sind wir ebenfalls sofort befreundet.
//   PUT    /api/friendships/:id      Body { accept: true|false } → Anfrage von :id annehmen oder ablehnen
//   DELETE /api/friendships/:id      Anfrage zurückziehen oder Freundschaft beenden (für beide Seiten)
//   POST   /api/friendships/legacy   Body { ids } → alte Einträge der eigenen Liste übernehmen (nur einseitig)
//
// Poker gegen Freunde (alle mit Header X-Player + X-Token; der Server mischt, verteilt und wertet aus):
//   GET    /api/poker                → { tables: [...] }  Einladungen und eigener Tisch
//   POST   /api/poker                Body { invite: [ids], buyIn } → { table }  Tisch eröffnen (Gastgeber sitzt)
//   GET    /api/poker/:id            → { table }  eigene Sicht: fremde Karten erst beim Showdown
//   POST   /api/poker/:id            Body { cmd, amount } → { ok, cashout, table }
//                                    cmd: join | decline | start | fold | check | call | raise | allin | back | rebuy | leave
//   Zug-Timer, nächste Straße und nächste Hand werden bei jeder Anfrage nachgeholt (Polling etwa jede Sekunde).
//
// Tokens werden nur als SHA-256-Hash gespeichert.

const ID_RE = /^[a-z0-9]{8,40}$/;
const NAME_RE = /^[\p{L}\p{N} _.\-!?]+$/u;
const COLOR_RE = /^#[0-9a-f]{6}$/i;
const WORD_RE = /^[a-z]{2,12}$/;
const ACH_RE = /^[a-z0-9]{2,20}$/;
const COUNTER_RE = /^[a-zA-Z]{2,16}$/;
const MAX_BODY = 64 * 1024;
const MAX_CHIPS = 1e13;
const GONE_AFTER = 6 * 36e5;
const MACHINES = ['fortune', 'pirates', 'gems', 'neon'];
const DUEL_BETS = [10, 50, 100, 500, 1000];
const DUEL_SPINS = 10;
const DUEL_MAX_MULT = 5000;
const DUEL_OPEN_MAX = 20;
const DUEL_DAYS = 14;
const DUEL_EXPIRE = 7 * 864e5;
const FRIEND_REQ_MAX = 30;
const FRIEND_LEGACY_MAX = 60;
const POKER_MIN_BUYIN = 100;
const POKER_MAX_BUYIN = 1e9;
const POKER_MAX_INVITES = 5;
const POKER_INVITE_DAYS = 2;
const POKER_CMDS = ['join', 'decline', 'start', 'fold', 'check', 'call', 'raise', 'allin', 'back', 'rebuy', 'leave'];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Token, X-Player',
  'Access-Control-Max-Age': '86400',
};

const json = (status, obj) => new Response(JSON.stringify(obj), {
  status,
  headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

let ready = null;
function ensureSchema(db) {
  if (!ready) {
    ready = db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS players (
        id TEXT PRIMARY KEY,
        token TEXT NOT NULL,
        name TEXT NOT NULL,
        name_key TEXT NOT NULL UNIQUE,
        chips INTEGER NOT NULL DEFAULT 0,
        info TEXT NOT NULL DEFAULT '{}',
        save TEXT NOT NULL DEFAULT '{}',
        created INTEGER NOT NULL,
        updated INTEGER NOT NULL
      )`),
      db.prepare('CREATE INDEX IF NOT EXISTS players_chips ON players (chips DESC)'),
      db.prepare(`CREATE TABLE IF NOT EXISTS duels (
        id TEXT PRIMARY KEY,
        a TEXT NOT NULL,
        b TEXT NOT NULL,
        machine TEXT NOT NULL,
        bet INTEGER NOT NULL,
        spins INTEGER NOT NULL,
        a_score INTEGER NOT NULL,
        b_score INTEGER,
        status TEXT NOT NULL,
        created INTEGER NOT NULL,
        updated INTEGER NOT NULL
      )`),
      db.prepare('CREATE INDEX IF NOT EXISTS duels_a ON duels (a, created)'),
      db.prepare('CREATE INDEX IF NOT EXISTS duels_b ON duels (b, created)'),
      // status: 'pending' (a fragt b an), 'friends' (gegenseitig, eine Zeile pro Paar),
      // 'legacy' (a hatte b schon vor den Anfragen in seiner Liste – nur für a sichtbar).
      db.prepare(`CREATE TABLE IF NOT EXISTS friendships (
        a TEXT NOT NULL,
        b TEXT NOT NULL,
        status TEXT NOT NULL,
        created INTEGER NOT NULL,
        PRIMARY KEY (a, b)
      )`),
      db.prepare('CREATE INDEX IF NOT EXISTS friendships_b ON friendships (b, status)'),
      db.prepare(`CREATE TABLE IF NOT EXISTS poker (
        id TEXT PRIMARY KEY,
        host TEXT NOT NULL,
        status TEXT NOT NULL,
        data TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 0,
        created INTEGER NOT NULL,
        updated INTEGER NOT NULL
      )`),
      db.prepare(`CREATE TABLE IF NOT EXISTS poker_members (
        tid TEXT NOT NULL,
        pid TEXT NOT NULL,
        st TEXT NOT NULL,
        updated INTEGER NOT NULL,
        PRIMARY KEY (tid, pid)
      )`),
      db.prepare('CREATE INDEX IF NOT EXISTS poker_members_pid ON poker_members (pid, st)'),
      db.prepare(`CREATE TABLE IF NOT EXISTS admin (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        salt TEXT NOT NULL,
        hash TEXT NOT NULL,
        owner TEXT NOT NULL,
        created INTEGER NOT NULL
      )`),
      // Geschenke vom Casino (werden in der D1-Konsole eingetragen). redeemed: Zeitpunkt der Einlösung.
      db.prepare(`CREATE TABLE IF NOT EXISTS gifts (
        id TEXT PRIMARY KEY,
        pid TEXT NOT NULL,
        amount INTEGER NOT NULL,
        message TEXT NOT NULL DEFAULT '',
        sender TEXT NOT NULL DEFAULT '',
        created INTEGER NOT NULL,
        redeemed INTEGER
      )`),
      db.prepare('CREATE INDEX IF NOT EXISTS gifts_pid ON gifts (pid, redeemed)'),
    ]).catch((e) => { ready = null; throw e; });
  }
  return ready;
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function cleanName(v) {
  const name = String(v ?? '').replace(/\s+/g, ' ').trim();
  const len = [...name].length;
  if (len < 2 || len > 16 || !NAME_RE.test(name)) return null;
  return name;
}

const nameKey = (name) => name.normalize('NFKC').toLowerCase();
const int = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(MAX_CHIPS, Math.floor(v))) : 0);

const sint = (v) => (Number.isFinite(v) ? Math.max(-MAX_CHIPS, Math.min(MAX_CHIPS, Math.floor(v))) : 0);

const matches = (re, v) => typeof v === 'string' && re.test(v);

function cleanNews(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 6).filter((n) => n && typeof n === 'object' && matches(WORD_RE, n.k)).map((n) => ({
    t: int(n.t), k: n.k, g: matches(WORD_RE, n.g) ? n.g : null, a: int(n.a),
  }));
}

function cleanGames(g) {
  const out = {};
  if (!g || typeof g !== 'object' || Array.isArray(g)) return out;
  for (const [k, v] of Object.entries(g).slice(0, 48)) if (WORD_RE.test(k)) out[k] = int(v);
  return out;
}

/** Nur bekannte, harmlose Felder für die Rangliste übernehmen. */
function cleanInfo(info) {
  const i = info && typeof info === 'object' ? info : {};
  return {
    color: matches(COLOR_RE, i.color) ? i.color : '#b46bff',
    biggest: int(i.biggest),
    biggestGame: matches(WORD_RE, i.biggestGame) ? i.biggestGame : null,
    fav: matches(WORD_RE, i.fav) ? i.fav : null,
    rounds: int(i.rounds),
    ach: Math.min(100, int(i.ach)),
    peak: int(i.peak),
    today: sint(i.today),
    news: cleanNews(i.news),
    games: cleanGames(i.games),
    machine: matches(WORD_RE, i.machine) ? i.machine : null,
    bonus: int(i.bonus),
    duelW: int(i.duelW),
    duelL: int(i.duelL),
    avatar: matches(WORD_RE, i.avatar) ? i.avatar : null,
    theme: matches(WORD_RE, i.theme) ? i.theme : null,
    badge: matches(ACH_RE, i.badge) ? i.badge : null,
    bio: cleanBio(i.bio),
    achs: Array.isArray(i.achs) ? [...new Set(i.achs.filter((a) => matches(ACH_RE, a)))].slice(0, 120) : [],
    c: cleanCounters(i.c),
    casino: cleanCasino(i.casino),
    wagered: int(i.wagered),
    won: int(i.won),
    since: int(i.since),
  };
}

function cleanBio(t) {
  if (typeof t !== 'string') return '';
  return [...t.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, 60).join('');
}

/** Mein Casino für Besuche: Name und Aufbau als kurze Zeichenkette (die App prüft den Aufbau noch einmal selbst). */
function cleanCasino(c) {
  const n = c && matches(/^[0-9a-z]{1,200}$/, c.d) ? [...cleanBio(c.n)].slice(0, 20).join('') : '';
  return n ? { n, d: c.d } : null;
}

function cleanCounters(c) {
  const out = {};
  if (!c || typeof c !== 'object' || Array.isArray(c)) return out;
  for (const [k, v] of Object.entries(c).slice(0, 24)) if (COUNTER_RE.test(k)) out[k] = int(v);
  return out;
}

function parseJson(text, fallback) {
  try { return JSON.parse(text); } catch { return fallback; }
}

async function board(db) {
  const { results } = await db.prepare(
    'SELECT id, name, chips, info, updated FROM players ORDER BY chips DESC, updated ASC LIMIT 200',
  ).all();
  return json(200, {
    players: results.map((p) => ({ id: p.id, name: p.name, chips: p.chips, info: parseJson(p.info, {}), updated: p.updated })),
    now: Date.now(),
  });
}

async function readPlayer(db, id, token) {
  const row = await db.prepare('SELECT token, name, save FROM players WHERE id = ?').bind(id).first();
  if (!row) return json(404, { error: 'unknown' });
  if (!token || row.token !== await sha256(token)) return json(403, { error: 'token' });
  return json(200, { name: row.name, save: parseJson(row.save, {}) });
}

async function writePlayer(db, id, token, request) {
  if (!token || token.length < 16 || token.length > 128) return json(403, { error: 'token' });
  const text = await request.text();
  if (text.length > MAX_BODY) return json(413, { error: 'too-large' });
  const body = parseJson(text, null);
  if (!body || typeof body !== 'object') return json(400, { error: 'body' });

  const name = cleanName(body.name);
  if (!name) return json(400, { error: 'name' });
  if (!Number.isInteger(body.chips) || body.chips < 0 || body.chips > MAX_CHIPS) return json(400, { error: 'chips' });
  const info = JSON.stringify(cleanInfo(body.info));
  const save = JSON.stringify(body.save && typeof body.save === 'object' ? body.save : {});
  const hash = await sha256(token);
  const key = nameKey(name);
  const now = Date.now();

  const existing = await db.prepare("SELECT token, json_extract(save, '$.rev') AS rev, json_extract(save, '$.saved') AS saved FROM players WHERE id = ?").bind(id).first();
  if (existing && existing.token !== hash) return json(403, { error: 'token' });
  // Stand-Nummer: ein älterer Stand (anderes Gerät war schon weiter) überschreibt nichts.
  const rev = body.save && Number.isInteger(body.save.rev) ? body.save.rev : null;
  if (existing && rev !== null && Number.isInteger(existing.rev) && rev <= existing.rev) {
    // Derselbe Stand noch einmal (z. B. erneut gesendet): nichts zu tun.
    if (rev === existing.rev && body.save.saved === existing.saved) return json(200, { ok: true });
    return json(412, { error: 'stale' });
  }
  // Gelöschtes Konto kommt nicht von allein zurück (alter Spielstand auf einem Gerät).
  const born = body.save && Number.isFinite(body.save.created) ? body.save.created : now;
  if (!existing && born < now - GONE_AFTER) return json(410, { error: 'gone' });
  const taken = await db.prepare('SELECT id FROM players WHERE name_key = ? AND id != ?').bind(key, id).first();
  if (taken) return json(409, { error: 'name-taken' });

  try {
    // Das WHERE sorgt dafür, dass auch bei gleichzeitigen Anfragen nur das richtige Token schreibt.
    const res = await db.prepare(
      `INSERT INTO players (id, token, name, name_key, chips, info, save, created, updated)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)
       ON CONFLICT (id) DO UPDATE SET
         name = excluded.name, name_key = excluded.name_key, chips = excluded.chips,
         info = excluded.info, save = excluded.save, updated = excluded.updated
       WHERE players.token = excluded.token`,
    ).bind(id, hash, name, key, body.chips, info, save, now).run();
    if (!res.meta || res.meta.changes === 0) return json(403, { error: 'token' });
  } catch (e) {
    if (String(e && e.message).includes('UNIQUE')) return json(409, { error: 'name-taken' });
    throw e;
  }
  return json(200, { ok: true });
}

const publicRow = (p) => ({ id: p.id, name: p.name, chips: p.chips, info: parseJson(p.info, {}), updated: p.updated });

async function friendsList(db, url) {
  const ids = [...new Set((url.searchParams.get('ids') || '').split(',').filter((id) => ID_RE.test(id)))].slice(0, 60);
  if (!ids.length) return json(200, { players: [] });
  const { results } = await db.prepare(
    `SELECT id, name, chips, info, updated FROM players WHERE id IN (${ids.map(() => '?').join(',')})`,
  ).bind(...ids).all();
  return json(200, { players: results.map(publicRow) });
}

/** Absender prüfen: Header X-Player + X-Token. → { id, name } oder null */
async function auth(db, request) {
  const id = request.headers.get('X-Player') || '';
  const token = request.headers.get('X-Token') || '';
  if (!ID_RE.test(id) || !token || token.length > 128) return null;
  const row = await db.prepare('SELECT id, name, token FROM players WHERE id = ?').bind(id).first();
  if (!row || row.token !== await sha256(token)) return null;
  return { id: row.id, name: row.name };
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > 4096) return null;
  const body = parseJson(text, null);
  return body && typeof body === 'object' ? body : null;
}

const validScore = (v, bet, spins) => Number.isInteger(v) && v >= 0 && v <= bet * spins * DUEL_MAX_MULT;

/** Duell aus Sicht eines Spielers. Die Punkte des Herausforderers bleiben bis zum Zug des Gegners verborgen. */
function duelView(d, me, now) {
  const status = d.status === 'open' && now - d.created > DUEL_EXPIRE ? 'expired' : d.status;
  const hide = d.b === me && d.status === 'open';
  return {
    id: d.id, from: d.a, fromName: d.a_name || '?', to: d.b, toName: d.b_name || '?',
    machine: d.machine, bet: d.bet, spins: d.spins, status,
    fromScore: hide ? null : d.a_score, toScore: d.b_score, created: d.created, updated: d.updated,
  };
}

const DUEL_SELECT = `SELECT d.*, pa.name AS a_name, pb.name AS b_name FROM duels d
  LEFT JOIN players pa ON pa.id = d.a LEFT JOIN players pb ON pb.id = d.b`;

async function listDuels(db, me) {
  const now = Date.now();
  const { results } = await db.prepare(
    `${DUEL_SELECT} WHERE (d.a = ?1 OR d.b = ?1) AND d.created > ?2 ORDER BY d.created DESC LIMIT 40`,
  ).bind(me.id, now - DUEL_DAYS * 864e5).all();
  return json(200, { duels: results.map((d) => duelView(d, me.id, now)), now });
}

async function createDuel(db, me, request) {
  const body = await readBody(request);
  if (!body) return json(400, { error: 'body' });
  const { to, machine, bet, spins, score } = body;
  if (!matches(ID_RE, to) || to === me.id) return json(400, { error: 'to' });
  if (!MACHINES.includes(machine) || !DUEL_BETS.includes(bet) || spins !== DUEL_SPINS) return json(400, { error: 'rules' });
  if (!validScore(score, bet, spins)) return json(400, { error: 'score' });
  const opp = await db.prepare('SELECT id FROM players WHERE id = ?').bind(to).first();
  if (!opp) return json(404, { error: 'unknown' });
  const open = await db.prepare("SELECT COUNT(*) AS n FROM duels WHERE a = ? AND status = 'open'").bind(me.id).first();
  if (open && open.n >= DUEL_OPEN_MAX) return json(429, { error: 'too-many' });
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  const now = Date.now();
  await db.prepare(
    `INSERT INTO duels (id, a, b, machine, bet, spins, a_score, b_score, status, created, updated)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, NULL, 'open', ?8, ?8)`,
  ).bind(id, me.id, to, machine, bet, spins, score, now).run();
  return json(200, { ok: true, id });
}

async function answerDuel(db, me, id, request) {
  const body = await readBody(request);
  if (!body) return json(400, { error: 'body' });
  const d = await db.prepare('SELECT * FROM duels WHERE id = ?').bind(id).first();
  if (!d || d.b !== me.id) return json(404, { error: 'unknown' });
  const now = Date.now();
  if (d.status !== 'open' || now - d.created > DUEL_EXPIRE) return json(409, { error: 'closed' });
  let res;
  if (body.decline === true) {
    res = await db.prepare("UPDATE duels SET status = 'declined', updated = ?1 WHERE id = ?2 AND status = 'open'").bind(now, id).run();
  } else {
    if (!validScore(body.score, d.bet, d.spins)) return json(400, { error: 'score' });
    res = await db.prepare("UPDATE duels SET b_score = ?1, status = 'done', updated = ?2 WHERE id = ?3 AND status = 'open'")
      .bind(body.score, now, id).run();
  }
  if (!res.meta || res.meta.changes === 0) return json(409, { error: 'closed' });
  const row = await db.prepare(`${DUEL_SELECT} WHERE d.id = ?`).bind(id).first();
  return json(200, { duel: duelView(row, me.id, now) });
}

// ---------------------------------------------------------------- Freundschaften

/** Einladungscode im Freundes-Link: aus dem gespeicherten Token-Hash abgeleitet, nicht umkehrbar. */
const inviteCode = async (tokenHash) => (await sha256(`${tokenHash}:invite`)).slice(0, 12);

const pairRows = (db, x, y) => db.prepare(
  'SELECT a, b, status FROM friendships WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)',
).bind(x, y).all().then((r) => r.results);

/** Zwei Spieler befreunden: alte Zeilen des Paars ersetzen. */
function makeFriends(db, x, y) {
  return db.batch([
    db.prepare('DELETE FROM friendships WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)').bind(x, y),
    db.prepare("INSERT INTO friendships (a, b, status, created) VALUES (?1, ?2, 'friends', ?3)").bind(x, y, Date.now()),
  ]);
}

async function listFriendships(db, me) {
  const { results } = await db.prepare(
    `SELECT f.a, f.b, f.status, f.created, pa.name AS a_name, pb.name AS b_name FROM friendships f
     LEFT JOIN players pa ON pa.id = f.a LEFT JOIN players pb ON pb.id = f.b
     WHERE f.a = ?1 OR f.b = ?1 ORDER BY f.created DESC LIMIT 600`,
  ).bind(me.id).all();
  const friends = new Set();
  const incoming = [];
  const outgoing = [];
  for (const r of results) {
    const mine = r.a === me.id;
    const other = mine ? r.b : r.a;
    if (r.status === 'friends' || (r.status === 'legacy' && mine)) friends.add(other);
    else if (r.status === 'pending' && mine) outgoing.push({ id: r.b, name: r.b_name || '?', created: r.created });
    else if (r.status === 'pending') incoming.push({ id: r.a, name: r.a_name || '?', created: r.created });
  }
  return json(200, { friends: [...friends], incoming, outgoing });
}

async function requestFriend(db, me, request) {
  const body = await readBody(request);
  if (!body) return json(400, { error: 'body' });
  const { to, code } = body;
  if (!matches(ID_RE, to) || to === me.id) return json(400, { error: 'to' });
  const other = await db.prepare('SELECT id, token FROM players WHERE id = ?').bind(to).first();
  if (!other) return json(404, { error: 'unknown' });
  const rows = await pairRows(db, me.id, to);
  if (rows.some((r) => r.status === 'friends' || (r.status === 'legacy' && r.a === me.id))) return json(200, { status: 'friends' });
  const viaLink = typeof code === 'string' && code.length === 12 && code === await inviteCode(other.token);
  const theyAsked = rows.some((r) => r.status === 'pending' && r.a === to);
  if (viaLink || theyAsked) {
    await makeFriends(db, me.id, to);
    return json(200, { status: 'friends' });
  }
  if (rows.some((r) => r.status === 'pending' && r.a === me.id)) return json(200, { status: 'pending' });
  const open = await db.prepare("SELECT COUNT(*) AS n FROM friendships WHERE a = ? AND status = 'pending'").bind(me.id).first();
  if (open && open.n >= FRIEND_REQ_MAX) return json(429, { error: 'too-many' });
  await db.prepare("INSERT OR IGNORE INTO friendships (a, b, status, created) VALUES (?1, ?2, 'pending', ?3)").bind(me.id, to, Date.now()).run();
  return json(200, { status: 'pending' });
}

async function answerFriend(db, me, from, request) {
  const body = await readBody(request);
  if (!body || typeof body.accept !== 'boolean') return json(400, { error: 'body' });
  const row = await db.prepare("SELECT a FROM friendships WHERE a = ?1 AND b = ?2 AND status = 'pending'").bind(from, me.id).first();
  if (!row) return json(404, { error: 'unknown' });
  if (body.accept) {
    await makeFriends(db, from, me.id);
    return json(200, { status: 'friends' });
  }
  await db.prepare("DELETE FROM friendships WHERE a = ?1 AND b = ?2 AND status = 'pending'").bind(from, me.id).run();
  return json(200, { status: 'declined' });
}

async function removeFriend(db, me, other) {
  await db.prepare('DELETE FROM friendships WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)').bind(me.id, other).run();
  return json(200, { ok: true });
}

async function legacyFriends(db, me, request) {
  const body = await readBody(request);
  if (!body || !Array.isArray(body.ids)) return json(400, { error: 'body' });
  const ids = [...new Set(body.ids.filter((id) => matches(ID_RE, id) && id !== me.id))].slice(0, FRIEND_LEGACY_MAX);
  if (!ids.length) return json(200, { added: 0 });
  const { results } = await db.prepare(`SELECT id FROM players WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all();
  const now = Date.now();
  if (results.length) {
    await db.batch(results.map((p) => db.prepare("INSERT OR IGNORE INTO friendships (a, b, status, created) VALUES (?1, ?2, 'legacy', ?3)").bind(me.id, p.id, now)));
  }
  return json(200, { added: results.length });
}

// ---------------------------------------------------------------- Poker gegen Freunde

// ==== ENGINE START ====
const MP_TURN_MS = 30000;
const MP_STREET_MS = 2200;
const MP_RESULT_MS = 9000;
const MP_SHOWDOWN_MS = 12000;
const MP_MISS_AWAY = 2;
const MP_LOG_MAX = 40;
const MP_RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const MP_SUITS = ['♠', '♥', '♦', '♣'];
const MP_STREETS = ['preflop', 'flop', 'turn', 'river'];
const mpRankNum = (c) => MP_RANKS.indexOf(c.slice(0, -1)) + 2;
const mpFmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Blinds aus dem Buy-in: 100 Big Blinds, mindestens 2/1. */
function mpBlinds(buyIn) {
  const bb = Math.max(2, Math.round(buyIn / 100));
  return { bb, sb: Math.max(1, Math.floor(bb / 2)) };
}

/** Gemischtes Deck (Fisher-Yates mit fairer Zufallszahl randInt(n) → 0 … n-1). */
function mpDeck(randInt) {
  const d = [];
  for (const s of MP_SUITS) for (const r of MP_RANKS) d.push(r + s);
  for (let i = d.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    const x = d[i]; d[i] = d[j]; d[j] = x;
  }
  return d;
}

function mpStraight(list) {
  const u = list.slice();
  if (u.length && u[0].n === 14) u.push({ s: u[0].s, n: 1 });
  for (let i = 0; i + 4 < u.length; i++) if (u[i].n - u[i + 4].n === 4) return u.slice(i, i + 5);
  return null;
}

/** Wert der besten 5-Karten-Hand aus 5–7 Karten (größer = besser). */
function mpScore(cards) {
  const list = cards.map((c) => ({ s: c.slice(-1), n: mpRankNum(c) })).sort((a, b) => b.n - a.n);
  const bySuit = {};
  for (const x of list) (bySuit[x.s] = bySuit[x.s] || []).push(x);
  let flush = null;
  for (const s of MP_SUITS) if (bySuit[s] && bySuit[s].length >= 5) flush = bySuit[s];
  let cat;
  let five;
  if (flush && (five = mpStraight(flush))) cat = 8;
  else {
    const groups = [];
    for (const x of list) {
      const g = groups[groups.length - 1];
      if (g && g[0].n === x.n) g.push(x);
      else groups.push([x]);
    }
    groups.sort((a, b) => b.length - a.length || b[0].n - a[0].n);
    const rest = (used) => list.filter((x) => !used.includes(x));
    const uniq = [];
    for (const x of list) if (!uniq.length || uniq[uniq.length - 1].n !== x.n) uniq.push(x);
    if (groups[0].length === 4) { cat = 7; five = [...groups[0], rest(groups[0])[0]]; }
    else if (groups[0].length === 3 && groups[1] && groups[1].length >= 2) { cat = 6; five = [...groups[0], ...groups[1].slice(0, 2)]; }
    else if (flush) { cat = 5; five = flush.slice(0, 5); }
    else if ((five = mpStraight(uniq))) cat = 4;
    else if (groups[0].length === 3) { cat = 3; five = [...groups[0], ...rest(groups[0]).slice(0, 2)]; }
    else if (groups[0].length === 2 && groups[1] && groups[1].length === 2) {
      cat = 2;
      const used = [...groups[0], ...groups[1]];
      five = [...used, rest(used)[0]].filter(Boolean);
    } else if (groups[0].length === 2) { cat = 1; five = [...groups[0], ...rest(groups[0]).slice(0, 3)]; }
    else { cat = 0; five = list.slice(0, 5); }
  }
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 16 + (five[i] ? five[i].n : 0);
  return score;
}

const mpFresh = () => ({ cards: [], inHand: false, folded: true, allIn: false, bet: 0, committed: 0, acted: false, fullActed: false, last: '' });

/** Neuer Tisch. players[0] ist der Gastgeber (sitzt schon), die anderen sind eingeladen. */
function mpCreate({ id, buyIn, now, players }) {
  const { sb, bb } = mpBlinds(buyIn);
  return {
    id, buyIn, sb, bb, created: now, updated: now, started: false, closed: false, handNo: 0, dealer: -1,
    host: players[0].id,
    seats: players.map((p, i) => ({
      id: p.id, name: p.name, color: p.color || '#b46bff', st: i === 0 ? 'seated' : 'invited',
      stack: i === 0 ? buyIn : 0, paid: i === 0 ? buyIn : 0, cashout: 0, away: false, miss: 0, ...mpFresh(),
    })),
    hand: null,
    log: [],
  };
}

function mpLog(t, text) {
  t.log.push({ n: t.handNo, x: text });
  if (t.log.length > MP_LOG_MAX) t.log.splice(0, t.log.length - MP_LOG_MAX);
}

function mpNext(t, from, pred) {
  const n = t.seats.length;
  for (let k = 1; k <= n; k++) {
    const i = (((from + k) % n) + n) % n;
    if (pred(i)) return i;
  }
  return -1;
}

const mpLive = (t, i) => t.seats[i].inHand && !t.seats[i].folded;
const mpCanAct = (t, i) => mpLive(t, i) && !t.seats[i].allIn;
const mpPot = (t) => t.seats.reduce((a, s) => a + s.committed, 0);
/** Wer in der nächsten Hand mitspielt. */
const mpEligible = (t) => t.seats.map((s, i) => (s.st === 'seated' && s.stack > 0 && !s.away ? i : -1)).filter((i) => i >= 0);

function mpPost(t, i, amount, label) {
  const s = t.seats[i];
  const a = Math.min(amount, s.stack);
  s.stack -= a; s.bet += a; s.committed += a;
  if (s.stack === 0) s.allIn = true;
  s.last = label;
}

/** Neue Hand austeilen. → false, wenn weniger als zwei Spieler bereit sind. */
function mpStartHand(t, now, randInt) {
  const playing = mpEligible(t);
  if (playing.length < 2) return false;
  t.handNo++;
  t.seats.forEach((s, i) => Object.assign(s, mpFresh(), { inHand: playing.includes(i), folded: !playing.includes(i) }));
  t.dealer = mpNext(t, t.dealer < 0 ? randInt(t.seats.length) : t.dealer, (i) => t.seats[i].inHand);
  const h = { no: t.handNo, deck: mpDeck(randInt), board: [], street: 'preflop', phase: 'betting', results: null, toAct: -1, deadline: 0, waitUntil: 0, nextAt: 0 };
  t.hand = h;
  const headsUp = playing.length === 2;
  h.sbIdx = headsUp ? t.dealer : mpNext(t, t.dealer, (i) => t.seats[i].inHand);
  h.bbIdx = mpNext(t, h.sbIdx, (i) => t.seats[i].inHand);
  mpPost(t, h.sbIdx, t.sb, 'Small Blind');
  mpPost(t, h.bbIdx, t.bb, 'Big Blind');
  h.currentBet = t.bb;
  h.minRaise = t.bb;
  for (let round = 0; round < 2; round++) {
    let i = t.dealer;
    for (let k = 0; k < playing.length; k++) {
      i = mpNext(t, i, (j) => t.seats[j].inHand);
      t.seats[i].cards.push(h.deck.pop());
    }
  }
  mpLog(t, `— Hand #${t.handNo} · Dealer: ${t.seats[t.dealer].name} · Blinds ${mpFmt(t.sb)}/${mpFmt(t.bb)} —`);
  h.toAct = mpNext(t, h.bbIdx, (i) => mpCanAct(t, i));
  mpCheckRound(t, now, h.toAct);
  return true;
}

/** Erlaubte Aktionen für Platz i. */
function mpLegal(t, i) {
  const h = t.hand;
  const s = t.seats[i];
  const toCall = Math.max(0, h.currentBet - s.bet);
  const callAmount = Math.min(toCall, s.stack);
  const maxTo = s.bet + s.stack;
  const minTo = Math.min(maxTo, h.currentBet + h.minRaise);
  const canRaise = !s.fullActed && maxTo > h.currentBet;
  return { check: toCall === 0, call: toCall > 0, callAmount, raise: canRaise, minRaiseTo: minTo, maxRaiseTo: maxTo, allIn: s.stack > 0 && (canRaise || toCall >= s.stack) };
}

/** Aktion: 'fold' | 'check' | 'call' | 'raise' (amount = Gesamteinsatz dieser Straße) | 'allin'. → false, wenn nicht erlaubt. */
function mpAct(t, i, type, amount, now, auto = false) {
  const h = t.hand;
  if (!h || h.phase !== 'betting' || h.toAct !== i) return false;
  const s = t.seats[i];
  const L = mpLegal(t, i);
  if (type === 'allin') {
    const to = s.bet + s.stack;
    type = to > h.currentBet && L.raise ? 'raise' : 'call';
    amount = to;
  }
  if (type === 'check' && !L.check) type = 'call';
  if (type === 'call' && L.check) type = 'check';
  if (type === 'raise' && !L.raise) type = L.check ? 'check' : 'call';
  if (!['fold', 'check', 'call', 'raise'].includes(type)) return false;
  const before = s.bet;
  if (type === 'fold') { s.folded = true; s.last = 'Fold'; }
  else if (type === 'check') s.last = 'Check';
  else if (type === 'call') {
    const a = L.callAmount;
    s.stack -= a; s.bet += a; s.committed += a;
    if (s.stack === 0) s.allIn = true;
    s.last = s.allIn ? 'All-in' : 'Call';
  } else {
    const to = Math.max(L.minRaiseTo, Math.min(Math.floor(Number(amount) || 0), L.maxRaiseTo));
    const add = to - s.bet;
    const prev = h.currentBet;
    s.stack -= add; s.bet += add; s.committed += add;
    if (s.stack === 0) s.allIn = true;
    if (to - prev >= h.minRaise) {
      h.minRaise = to - prev;
      for (const o of t.seats) if (o !== s) o.fullActed = false;
    }
    if (to > prev) {
      h.currentBet = to;
      for (const o of t.seats) if (o !== s) o.acted = false;
    }
    s.last = s.allIn ? 'All-in' : prev === 0 ? 'Bet' : 'Raise';
  }
  s.acted = true;
  s.fullActed = true;
  if (!auto) { s.miss = 0; s.away = false; }
  mpLog(t, `${s.name}: ${s.last}${s.bet > before && s.last !== 'Check' ? ` (${mpFmt(s.bet)})` : ''}${auto ? ' · Zeit abgelaufen' : ''}`);
  mpCheckRound(t, now, i);
  return true;
}

function mpCheckRound(t, now, from) {
  const h = t.hand;
  const live = t.seats.map((_, i) => i).filter((i) => mpLive(t, i));
  if (live.length === 1) { mpFinishFold(t, now, live[0]); return; }
  const actors = live.filter((i) => mpCanAct(t, i));
  const pending = actors.filter((i) => !t.seats[i].acted || t.seats[i].bet < h.currentBet);
  if (pending.length === 0 || (actors.length === 1 && t.seats[actors[0]].bet >= h.currentBet)) {
    h.phase = 'street-end';
    h.waitUntil = now + MP_STREET_MS;
    return;
  }
  h.toAct = mpNext(t, from === h.toAct && !t.seats[from].acted ? from - 1 : from, (i) => pending.includes(i));
  h.phase = 'betting';
  h.deadline = now + MP_TURN_MS;
}

/** Nächste Straße austeilen oder Showdown. */
function mpNextStreet(t, now) {
  const h = t.hand;
  if (!h || h.phase !== 'street-end') return;
  for (const s of t.seats) { s.bet = 0; s.acted = false; s.fullActed = false; if (s.inHand && !s.folded && !s.allIn) s.last = ''; }
  h.currentBet = 0;
  h.minRaise = t.bb;
  const idx = MP_STREETS.indexOf(h.street);
  if (idx === 3) { mpShowdown(t, now); return; }
  h.street = MP_STREETS[idx + 1];
  h.deck.pop(); // Brennkarte
  const n = h.street === 'flop' ? 3 : 1;
  for (let k = 0; k < n; k++) h.board.push(h.deck.pop());
  mpLog(t, `${{ flop: 'Flop', turn: 'Turn', river: 'River' }[h.street]}: ${h.board.slice(-n).join(' ')}`);
  const actors = t.seats.map((_, i) => i).filter((i) => mpCanAct(t, i));
  if (actors.length >= 2) {
    h.phase = 'betting';
    h.toAct = mpNext(t, t.dealer, (i) => mpCanAct(t, i));
    h.deadline = now + MP_TURN_MS;
  } else {
    h.phase = 'street-end';
    h.waitUntil = now + MP_STREET_MS;
  }
}

function mpEndHand(t, now, results, wait) {
  const h = t.hand;
  for (const [i, a] of Object.entries(results.winnings)) t.seats[i].stack += a;
  h.results = results;
  h.phase = 'done';
  h.toAct = -1;
  h.nextAt = now + wait;
}

function mpFinishFold(t, now, w) {
  const total = mpPot(t);
  mpEndHand(t, now, { showdown: false, pots: [{ amount: total, winners: [w] }], winnings: { [w]: total }, shown: [] }, MP_RESULT_MS);
  mpLog(t, `${t.seats[w].name} gewinnt ${mpFmt(total)} – alle anderen haben gepasst.`);
}

/** Haupt- und Side-Pots aus den Einsätzen. */
function mpPots(t) {
  const remaining = t.seats.map((s) => s.committed);
  const pots = [];
  while (remaining.some((x) => x > 0)) {
    const live = remaining.map((_, i) => i).filter((i) => mpLive(t, i) && remaining[i] > 0);
    if (!live.length) {
      const rest = remaining.reduce((a, b) => a + b, 0);
      if (pots.length) pots[pots.length - 1].amount += rest;
      break;
    }
    const lvl = Math.min(...live.map((i) => remaining[i]));
    let amount = 0;
    for (let i = 0; i < remaining.length; i++) {
      const x = Math.min(remaining[i], lvl);
      amount += x;
      remaining[i] -= x;
    }
    const prev = pots[pots.length - 1];
    if (prev && prev.eligible.join() === live.join()) prev.amount += amount;
    else pots.push({ amount, eligible: live });
  }
  return pots;
}

function mpShowdown(t, now) {
  const h = t.hand;
  h.street = 'showdown';
  const live = t.seats.map((_, i) => i).filter((i) => mpLive(t, i));
  const score = {};
  for (const i of live) score[i] = mpScore([...t.seats[i].cards, ...h.board]);
  const order = [];
  for (let k = 1; k <= t.seats.length; k++) order.push((t.dealer + k) % t.seats.length);
  const winnings = {};
  const pots = [];
  for (const p of mpPots(t)) {
    if (p.eligible.length === 1) {
      const w = p.eligible[0];
      winnings[w] = (winnings[w] || 0) + p.amount;
      pots.push({ amount: p.amount, winners: [w], uncontested: true });
      continue;
    }
    const best = Math.max(...p.eligible.map((i) => score[i]));
    const ws = order.filter((i) => p.eligible.includes(i) && score[i] === best);
    const share = Math.floor(p.amount / ws.length);
    let odd = p.amount - share * ws.length;
    for (const w of ws) {
      const extra = odd > 0 ? 1 : 0;
      odd -= extra;
      winnings[w] = (winnings[w] || 0) + share + extra;
    }
    pots.push({ amount: p.amount, winners: ws });
  }
  mpEndHand(t, now, { showdown: true, pots, winnings, shown: live }, MP_SHOWDOWN_MS);
  mpLog(t, `Showdown: ${live.map((i) => `${t.seats[i].name} ${t.seats[i].cards.join(' ')}`).join(' · ')}`);
  for (const p of pots) if (!p.uncontested) mpLog(t, `${p.winners.map((w) => t.seats[w].name).join(' & ')} ${p.winners.length > 1 ? 'teilen sich' : 'gewinnt'} ${mpFmt(p.amount)}.`);
}

/** Spieler i verlässt die Hand (Aufstehen): passt, auch wenn er nicht am Zug ist. */
function mpFoldOut(t, i, now) {
  const h = t.hand;
  if (!h || h.phase === 'done' || !mpLive(t, i)) return;
  if (h.phase === 'betting' && h.toAct === i) { mpAct(t, i, 'fold', 0, now); return; }
  const s = t.seats[i];
  s.folded = true;
  s.last = 'Fold';
  mpLog(t, `${s.name}: Fold`);
  const live = t.seats.map((_, k) => k).filter((k) => mpLive(t, k));
  if (live.length === 1) mpFinishFold(t, now, live[0]);
  else if (h.phase === 'betting') mpCheckRound(t, now, h.toAct);
}

// Befehl eines Spielers. cmd: 'start' | 'back' | 'rebuy' | 'leave' | 'join' | 'decline' | Poker-Aktion.
// → { ok, error?, cashout? }
function mpCommand(t, i, cmd, amount, now) {
  const s = t.seats[i];
  if (!s) return { ok: false, error: 'seat' };
  if (t.closed) return { ok: false, error: 'closed' };
  if (cmd === 'join') {
    if (s.st !== 'invited') return { ok: false, error: 'state' };
    Object.assign(s, mpFresh(), { st: 'seated', stack: t.buyIn, paid: t.buyIn, away: false, miss: 0 });
    mpLog(t, `${s.name} setzt sich an den Tisch.`);
    return { ok: true };
  }
  if (cmd === 'decline') {
    if (s.st !== 'invited') return { ok: false, error: 'state' };
    s.st = 'declined';
    mpLog(t, `${s.name} hat abgesagt.`);
    if (!t.seats.some((x) => x.st === 'invited') && !t.started && t.seats.filter((x) => x.st === 'seated').length < 2) mpLog(t, 'Niemand mehr eingeladen – lade neue Freunde an einen neuen Tisch ein.');
    return { ok: true };
  }
  if (s.st !== 'seated') return { ok: false, error: 'state' };
  if (cmd === 'leave') {
    mpFoldOut(t, i, now);
    const out = s.stack;
    s.cashout += out;
    s.stack = 0;
    s.st = 'left';
    s.away = false;
    mpLog(t, `${s.name} steht auf (${mpFmt(out)} Chips).`);
    if (!t.seats.some((x) => x.st === 'seated')) t.closed = true;
    return { ok: true, cashout: out };
  }
  if (cmd === 'start') {
    if (t.started) return { ok: true };
    if (t.seats.filter((x) => x.st === 'seated' && x.stack > 0).length < 2) return { ok: false, error: 'players' };
    t.started = true;
    mpLog(t, `${s.name} startet das Spiel.`);
    return { ok: true };
  }
  if (cmd === 'back') { s.away = false; s.miss = 0; return { ok: true }; }
  if (cmd === 'rebuy') {
    if (s.stack > 0 || mpLive(t, i) && t.hand && t.hand.phase !== 'done') return { ok: false, error: 'state' };
    s.stack = t.buyIn;
    s.paid += t.buyIn;
    mpLog(t, `${s.name} kauft für ${mpFmt(t.buyIn)} nach.`);
    return { ok: true };
  }
  return mpAct(t, i, cmd, amount, now) ? { ok: true } : { ok: false, error: 'turn' };
}

/** Zeit-abhängige Schritte: Zug-Timer, nächste Straße, nächste Hand. → true, wenn sich etwas geändert hat. */
function mpAdvance(t, now, randInt) {
  let changed = false;
  for (let guard = 0; guard < 60 && t.started && !t.closed; guard++) {
    const h = t.hand;
    if (!h || h.phase === 'done') {
      if (h && now < h.nextAt) break;
      if (!mpStartHand(t, now, randInt)) break;
      changed = true;
      continue;
    }
    if (h.phase === 'street-end') {
      if (now < h.waitUntil) break;
      mpNextStreet(t, now);
      changed = true;
      continue;
    }
    const s = t.seats[h.toAct];
    if (!(s.away || s.st !== 'seated' || now >= h.deadline)) break;
    if (!s.away && s.st === 'seated' && ++s.miss >= MP_MISS_AWAY) {
      s.away = true;
      mpLog(t, `${s.name} ist abwesend und setzt aus.`);
    }
    mpAct(t, h.toAct, mpLegal(t, h.toAct).check ? 'check' : 'fold', 0, now, true);
    changed = true;
  }
  if (changed) t.updated = now;
  return changed;
}

/** Sicht eines Spielers: fremde Karten nur beim Showdown, kein Deck. */
function mpView(t, me, now) {
  const h = t.hand;
  const shown = h && h.phase === 'done' && h.results ? h.results.shown : [];
  return {
    id: t.id, buyIn: t.buyIn, sb: t.sb, bb: t.bb, host: t.host, started: t.started, closed: t.closed, handNo: t.handNo, dealer: t.dealer, me, now,
    seats: t.seats.map((s, i) => ({
      id: s.id, name: s.name, color: s.color, st: s.st, stack: s.stack, away: s.away, inHand: s.inHand, folded: s.folded, allIn: s.allIn,
      bet: s.bet, committed: s.committed, last: s.last,
      cards: i === me || shown.includes(i) ? s.cards : s.cards.map(() => null),
      ...(i === me ? { cashout: s.cashout, paid: s.paid } : {}),
    })),
    hand: h ? {
      no: h.no, street: h.street, board: h.board, phase: h.phase, toAct: h.toAct, deadline: h.deadline, nextAt: h.nextAt,
      currentBet: h.currentBet, sbIdx: h.sbIdx, bbIdx: h.bbIdx, results: h.results, pot: mpPot(t),
      legal: h.phase === 'betting' && h.toAct === me ? mpLegal(t, me) : null,
    } : null,
    log: t.log.slice(-25),
  };
}
// ==== ENGINE END ====

/** Faire Zufallszahl 0 … n-1 (Verwerfungsmethode, kein Modulo-Bias). */
function randInt(n) {
  if (n <= 1) return 0;
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % n;
  }
}

async function friendSet(db, me) {
  const { results } = await db.prepare('SELECT a, b, status FROM friendships WHERE a = ?1 OR b = ?1').bind(me).all();
  const out = new Set();
  for (const r of results) {
    if (r.status === 'friends') out.add(r.a === me ? r.b : r.a);
    else if (r.status === 'legacy' && r.a === me) out.add(r.b);
  }
  return out;
}

/** Sitzt der Spieler schon an einem anderen offenen Tisch? */
const seatedElsewhere = (db, pid, tid) => db.prepare(
  `SELECT m.tid FROM poker_members m JOIN poker p ON p.id = m.tid
   WHERE m.pid = ?1 AND m.st = 'seated' AND p.status = 'open' AND m.tid != ?2 LIMIT 1`,
).bind(pid, tid).first();

const chipsOf = (db, pid) => db.prepare('SELECT chips FROM players WHERE id = ?').bind(pid).first().then((r) => (r ? r.chips : 0));

function pokerMembers(db, t) {
  const now = Date.now();
  return db.batch(t.seats.map((s) => db.prepare(
    'INSERT INTO poker_members (tid, pid, st, updated) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (tid, pid) DO UPDATE SET st = excluded.st, updated = excluded.updated',
  ).bind(t.id, s.id, s.st, now)));
}

async function pokerSave(db, row, t) {
  const res = await db.prepare('UPDATE poker SET data = ?1, version = version + 1, status = ?2, updated = ?3 WHERE id = ?4 AND version = ?5')
    .bind(JSON.stringify(t), t.closed ? 'closed' : 'open', Date.now(), row.id, row.version).run();
  return !!(res.meta && res.meta.changes === 1);
}

async function listPoker(db, me) {
  const { results } = await db.prepare(
    `SELECT p.id, p.data, p.updated, m.st FROM poker_members m JOIN poker p ON p.id = m.tid
     WHERE m.pid = ?1 AND p.status = 'open' AND m.st IN ('invited', 'seated') ORDER BY p.created DESC LIMIT 12`,
  ).bind(me.id).all();
  const now = Date.now();
  const tables = [];
  for (const r of results) {
    if (r.st === 'invited' && now - r.updated > POKER_INVITE_DAYS * 864e5) continue;
    const t = parseJson(r.data, null);
    if (!t) continue;
    const host = t.seats.find((s) => s.id === t.host) || t.seats[0];
    tables.push({
      id: t.id, st: r.st, buyIn: t.buyIn, sb: t.sb, bb: t.bb, started: t.started, hostName: host.name, created: t.created,
      seats: t.seats.map((s) => ({ name: s.name, st: s.st })),
    });
  }
  return json(200, { tables });
}

async function createPoker(db, me, request) {
  const body = await readBody(request);
  if (!body || !Array.isArray(body.invite)) return json(400, { error: 'body' });
  const buyIn = body.buyIn;
  if (!Number.isInteger(buyIn) || buyIn < POKER_MIN_BUYIN || buyIn > POKER_MAX_BUYIN) return json(400, { error: 'buyin' });
  const ids = [...new Set(body.invite.filter((id) => matches(ID_RE, id) && id !== me.id))];
  if (!ids.length || ids.length > POKER_MAX_INVITES) return json(400, { error: 'invite' });
  const friends = await friendSet(db, me.id);
  if (ids.some((id) => !friends.has(id))) return json(403, { error: 'not-friends' });
  if (await seatedElsewhere(db, me.id, '')) return json(409, { error: 'seated' });
  if ((await chipsOf(db, me.id)) < buyIn) return json(402, { error: 'chips' });
  const all = [me.id, ...ids];
  const { results } = await db.prepare(`SELECT id, name, info FROM players WHERE id IN (${all.map(() => '?').join(',')})`).bind(...all).all();
  const byId = new Map(results.map((p) => [p.id, p]));
  if (all.some((id) => !byId.has(id))) return json(404, { error: 'unknown' });
  const players = all.map((id) => {
    const p = byId.get(id);
    const info = parseJson(p.info, {});
    return { id, name: p.name, color: matches(COLOR_RE, info.color) ? info.color : '#b46bff' };
  });
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  const now = Date.now();
  const t = mpCreate({ id, buyIn, now, players });
  await db.prepare("INSERT INTO poker (id, host, status, data, version, created, updated) VALUES (?1, ?2, 'open', ?3, 0, ?4, ?4)")
    .bind(id, me.id, JSON.stringify(t), now).run();
  await pokerMembers(db, t);
  return json(200, { table: mpView(t, 0, now) });
}

async function viewPoker(db, me, id) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const row = await db.prepare('SELECT id, data, version FROM poker WHERE id = ?').bind(id).first();
    if (!row) return json(404, { error: 'unknown' });
    const t = parseJson(row.data, null);
    const i = t ? t.seats.findIndex((s) => s.id === me.id) : -1;
    if (i < 0) return json(404, { error: 'unknown' });
    const now = Date.now();
    if (mpAdvance(t, now, randInt) && !(await pokerSave(db, row, t))) continue;
    return json(200, { table: mpView(t, i, now) });
  }
  return json(409, { error: 'busy' });
}

async function commandPoker(db, me, id, request) {
  const body = await readBody(request);
  if (!body || !POKER_CMDS.includes(body.cmd)) return json(400, { error: 'body' });
  const amount = Number.isInteger(body.amount) ? body.amount : 0;
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await db.prepare('SELECT id, data, version FROM poker WHERE id = ?').bind(id).first();
    if (!row) return json(404, { error: 'unknown' });
    const t = parseJson(row.data, null);
    const i = t ? t.seats.findIndex((s) => s.id === me.id) : -1;
    if (i < 0) return json(404, { error: 'unknown' });
    const now = Date.now();
    mpAdvance(t, now, randInt);
    if (body.cmd === 'join') {
      if (await seatedElsewhere(db, me.id, id)) return json(409, { error: 'seated' });
      if ((await chipsOf(db, me.id)) < t.buyIn) return json(402, { error: 'chips' });
    }
    if (body.cmd === 'rebuy' && (await chipsOf(db, me.id)) < t.buyIn) return json(402, { error: 'chips' });
    const r = mpCommand(t, i, body.cmd, amount, now);
    if (!r.ok) return json(409, { error: r.error, table: mpView(t, i, now) });
    mpAdvance(t, now, randInt);
    t.updated = now;
    if (!(await pokerSave(db, row, t))) continue;
    if (['join', 'decline', 'leave'].includes(body.cmd)) await pokerMembers(db, t);
    return json(200, { ok: true, cashout: r.cashout || 0, table: mpView(t, i, now) });
  }
  return json(409, { error: 'busy' });
}

const toHex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function pbkdf2(password, saltHex) {
  const salt = new Uint8Array(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return toHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
}

const adminRow = (db) => db.prepare('SELECT salt, hash FROM admin WHERE id = 1').first();
const adminPassword = (body) => (body && typeof body.password === 'string' ? body.password : '');

async function adminCheck(db, request) {
  const row = await adminRow(db);
  if (!row) return json(503, { error: 'not-set' });
  const given = adminPassword(await readBody(request));
  if (!given || given.length > 200 || (await pbkdf2(given, row.salt)) !== row.hash) {
    await new Promise((r) => setTimeout(r, 800));
    return json(403, { error: 'password' });
  }
  return json(200, { ok: true });
}

async function adminSetup(db, me, request) {
  const given = adminPassword(await readBody(request));
  if (given.length < 6 || given.length > 200) return json(400, { error: 'too-short' });
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await pbkdf2(given, salt);
  const res = await db.prepare('INSERT OR IGNORE INTO admin (id, salt, hash, owner, created) VALUES (1, ?1, ?2, ?3, ?4)')
    .bind(salt, hash, me.id, Date.now()).run();
  if (!res.meta || res.meta.changes === 0) return json(409, { error: 'already-set' });
  return json(200, { ok: true });
}

// ---------------------------------------------------------------- Chips senden (nur Admin-Besitzer)

const SEND_ID_RE = /^p-[a-z0-9]{16}$/;
const MSG_MAX = 300;
const cleanMsg = (t) => (typeof t === 'string' ? [...t.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, MSG_MAX).join('') : '');
const adminOwner = async (db, me) => {
  const row = await db.prepare('SELECT salt, hash, owner FROM admin WHERE id = 1').first();
  return row && row.owner === me.id ? row : null;
};

/** Chips an einen anderen Spieler senden: Besitzer + Passwort. Die App bucht sie danach beim Sender ab. */
async function adminSend(db, me, request) {
  const row = await adminOwner(db, me);
  if (!row) return json(403, { error: 'owner' });
  const body = await readBody(request);
  const given = adminPassword(body);
  if (!given || given.length > 200 || (await pbkdf2(given, row.salt)) !== row.hash) {
    await new Promise((r) => setTimeout(r, 800));
    return json(403, { error: 'password' });
  }
  const { id, to, amount } = body;
  if (!matches(SEND_ID_RE, id)) return json(400, { error: 'id' });
  if (!matches(ID_RE, to) || to === me.id) return json(400, { error: 'to' });
  if (!Number.isInteger(amount) || amount < 1 || amount > GIFT_MAX) return json(400, { error: 'amount' });
  const target = await db.prepare('SELECT id, name FROM players WHERE id = ?').bind(to).first();
  if (!target) return json(404, { error: 'unknown' });
  const res = await db.prepare('INSERT OR IGNORE INTO gifts (id, pid, amount, message, sender, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
    .bind(id, to, amount, cleanMsg(body.message), me.name, Date.now()).run();
  if (!res.meta || res.meta.changes !== 1) {
    const old = await db.prepare('SELECT pid, amount FROM gifts WHERE id = ?').bind(id).first();
    if (!old || old.pid !== to || old.amount !== amount) return json(409, { error: 'exists' });
  }
  return json(200, { ok: true, id, to: { id: target.id, name: target.name }, amount });
}

/** Zuletzt gesendete Chips (nur für den Besitzer). */
async function adminSent(db, me) {
  if (!(await adminOwner(db, me))) return json(403, { error: 'owner' });
  const { results } = await db.prepare(
    `SELECT g.id, g.amount, g.message, g.created, g.redeemed, p.name FROM gifts g LEFT JOIN players p ON p.id = g.pid
     WHERE g.id LIKE 'p-%' ORDER BY g.created DESC LIMIT 15`,
  ).all();
  return json(200, { sent: results.map((g) => ({ id: g.id, name: g.name || '?', amount: g.amount, message: g.message, created: g.created, redeemed: g.redeemed })) });
}

// ---------------------------------------------------------------- Geschenke

const GIFT_MAX = 10000000;
const giftView = (g) => ({ id: g.id, amount: Math.max(0, Math.min(GIFT_MAX, Math.floor(g.amount))), message: String(g.message || '').slice(0, 500), sender: String(g.sender || '').slice(0, 40), created: g.created });

/** Offene Geschenke des Spielers. */
async function listGifts(db, me) {
  const { results } = await db.prepare('SELECT id, amount, message, sender, created FROM gifts WHERE pid = ? AND redeemed IS NULL ORDER BY created LIMIT 20').bind(me.id).all();
  return json(200, { gifts: results.map(giftView) });
}

/** Geschenk einlösen: klappt genau einmal (redeemed wird nur gesetzt, wenn es noch leer ist). */
async function redeemGift(db, me, id) {
  const now = Date.now();
  const r = await db.prepare('UPDATE gifts SET redeemed = ? WHERE id = ? AND pid = ? AND redeemed IS NULL').bind(now, id, me.id).run();
  if (!r.meta || r.meta.changes !== 1) return json(409, { error: 'redeemed' });
  const g = await db.prepare('SELECT id, amount, message, sender, created FROM gifts WHERE id = ?').bind(id).first();
  return json(200, { ok: true, gift: giftView(g) });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);
    const { pathname } = url;
    try {
      if (pathname === '/api/ping') return json(200, { ok: true });
      if (!env.DB) return json(500, { error: 'no-database' });
      await ensureSchema(env.DB);

      if (pathname === '/api/board' && request.method === 'GET') return await board(env.DB);
      if (pathname === '/api/friends' && request.method === 'GET') return await friendsList(env.DB, url);
      if (pathname === '/api/admin' && request.method === 'GET') return json(200, { set: !!(await adminRow(env.DB)) });
      if (pathname === '/api/admin' && request.method === 'POST') return await adminCheck(env.DB, request);
      if (pathname === '/api/admin/setup' && request.method === 'POST') {
        const me = await auth(env.DB, request);
        if (!me) return json(403, { error: 'token' });
        return await adminSetup(env.DB, me, request);
      }
      if ((pathname === '/api/admin/send' && request.method === 'POST') || (pathname === '/api/admin/sent' && request.method === 'GET')) {
        const me = await auth(env.DB, request);
        if (!me) return json(403, { error: 'token' });
        return pathname === '/api/admin/send' ? await adminSend(env.DB, me, request) : await adminSent(env.DB, me);
      }

      if (pathname === '/api/duels' || pathname.startsWith('/api/duel')) {
        const me = await auth(env.DB, request);
        if (!me) return json(403, { error: 'token' });
        if (pathname === '/api/duels' && request.method === 'GET') return await listDuels(env.DB, me);
        if (pathname === '/api/duel' && request.method === 'POST') return await createDuel(env.DB, me, request);
        const dm = pathname.match(/^\/api\/duel\/([a-z0-9]{8,40})$/);
        if (dm && request.method === 'PUT') return await answerDuel(env.DB, me, dm[1], request);
        return json(404, { error: 'not found' });
      }

      if (pathname === '/api/friendships' || pathname.startsWith('/api/friendships/')) {
        const me = await auth(env.DB, request);
        if (!me) return json(403, { error: 'token' });
        const method = request.method;
        if (pathname === '/api/friendships' && method === 'GET') return await listFriendships(env.DB, me);
        if (pathname === '/api/friendships' && method === 'POST') return await requestFriend(env.DB, me, request);
        if (pathname === '/api/friendships/legacy' && method === 'POST') return await legacyFriends(env.DB, me, request);
        const fm = pathname.match(/^\/api\/friendships\/([a-z0-9]{8,40})$/);
        if (fm && method === 'PUT') return await answerFriend(env.DB, me, fm[1], request);
        if (fm && method === 'DELETE') return await removeFriend(env.DB, me, fm[1]);
        return json(404, { error: 'not found' });
      }

      if (pathname === '/api/poker' || pathname.startsWith('/api/poker/')) {
        const me = await auth(env.DB, request);
        if (!me) return json(403, { error: 'token' });
        if (pathname === '/api/poker' && request.method === 'GET') return await listPoker(env.DB, me);
        if (pathname === '/api/poker' && request.method === 'POST') return await createPoker(env.DB, me, request);
        const pm = pathname.match(/^\/api\/poker\/([a-z0-9]{8,40})$/);
        if (pm && request.method === 'GET') return await viewPoker(env.DB, me, pm[1]);
        if (pm && request.method === 'POST') return await commandPoker(env.DB, me, pm[1], request);
        return json(404, { error: 'not found' });
      }

      if (pathname === '/api/gifts' || pathname.startsWith('/api/gifts/')) {
        const me = await auth(env.DB, request);
        if (!me) return json(403, { error: 'token' });
        if (pathname === '/api/gifts' && request.method === 'GET') return await listGifts(env.DB, me);
        const gm = pathname.match(/^\/api\/gifts\/([A-Za-z0-9_-]{1,40})$/);
        if (gm && request.method === 'POST') return await redeemGift(env.DB, me, gm[1]);
        return json(404, { error: 'not found' });
      }

      const m = pathname.match(/^\/api\/player\/([^/]+)$/);
      if (m) {
        const id = m[1];
        if (!ID_RE.test(id)) return json(400, { error: 'id' });
        const token = request.headers.get('X-Token') || '';
        if (request.method === 'GET') return await readPlayer(env.DB, id, token);
        if (request.method === 'PUT') return await writePlayer(env.DB, id, token, request);
        return json(405, { error: 'method' });
      }
      return json(404, { error: 'not found' });
    } catch (e) {
      console.error(e);
      return json(500, { error: 'server' });
    }
  },
};
