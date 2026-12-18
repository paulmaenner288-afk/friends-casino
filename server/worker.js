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
//
// Tokens werden nur als SHA-256-Hash gespeichert.

const ID_RE = /^[a-z0-9]{8,40}$/;
const NAME_RE = /^[\p{L}\p{N} _.\-!?]+$/u;
const COLOR_RE = /^#[0-9a-f]{6}$/i;
const WORD_RE = /^[a-z]{2,12}$/;
const MAX_BODY = 64 * 1024;
const MAX_CHIPS = 1e13;
const MACHINES = ['fortune', 'pirates', 'gems', 'neon'];
const DUEL_BETS = [10, 50, 100, 500, 1000];
const DUEL_SPINS = 10;
const DUEL_MAX_MULT = 5000;
const DUEL_OPEN_MAX = 20;
const DUEL_DAYS = 14;
const DUEL_EXPIRE = 7 * 864e5;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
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
      db.prepare(`CREATE TABLE IF NOT EXISTS admin (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        salt TEXT NOT NULL,
        hash TEXT NOT NULL,
        owner TEXT NOT NULL,
        created INTEGER NOT NULL
      )`),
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
  for (const [k, v] of Object.entries(g).slice(0, 12)) if (WORD_RE.test(k)) out[k] = int(v);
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
  };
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

  const existing = await db.prepare('SELECT token FROM players WHERE id = ?').bind(id).first();
  if (existing && existing.token !== hash) return json(403, { error: 'token' });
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

      if (pathname === '/api/duels' || pathname.startsWith('/api/duel')) {
        const me = await auth(env.DB, request);
        if (!me) return json(403, { error: 'token' });
        if (pathname === '/api/duels' && request.method === 'GET') return await listDuels(env.DB, me);
        if (pathname === '/api/duel' && request.method === 'POST') return await createDuel(env.DB, me, request);
        const dm = pathname.match(/^\/api\/duel\/([a-z0-9]{8,40})$/);
        if (dm && request.method === 'PUT') return await answerDuel(env.DB, me, dm[1], request);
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
