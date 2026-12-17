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
//
// Tokens werden nur als SHA-256-Hash gespeichert.

const ID_RE = /^[a-z0-9]{8,40}$/;
const NAME_RE = /^[\p{L}\p{N} _.\-!?]+$/u;
const COLOR_RE = /^#[0-9a-f]{6}$/i;
const WORD_RE = /^[a-z]{2,12}$/;
const MAX_BODY = 64 * 1024;
const MAX_CHIPS = 1e13;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Token',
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

const matches = (re, v) => typeof v === 'string' && re.test(v);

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

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const { pathname } = new URL(request.url);
    try {
      if (pathname === '/api/ping') return json(200, { ok: true });
      if (!env.DB) return json(500, { error: 'no-database' });
      await ensureSchema(env.DB);

      if (pathname === '/api/board' && request.method === 'GET') return await board(env.DB);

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
