// Nur für den lokalen Test-Server (server/dev-server.rb): führt die Poker-Engine aus.
// Aufruf: jsc -m server/mp-cli.js -- <eingabe.json>
// Eingabe: { t | create, me, cmd?, amount?, now }  →  Ausgabe: { t, changed, r, view }
import { mpCreate, mpAdvance, mpCommand, mpView } from '../js/games/mp-engine.js';
import { randInt } from '../js/rng.js';

const input = JSON.parse(read(arguments[0]));
const now = input.now;
const t = input.create ? mpCreate({ ...input.create, now }) : input.t;
let changed = !!input.create;
if (mpAdvance(t, now, randInt)) changed = true;
let r = null;
if (input.cmd) {
  r = mpCommand(t, input.me, input.cmd, input.amount || 0, now);
  if (r.ok) { changed = true; mpAdvance(t, now, randInt); t.updated = now; }
}
print(JSON.stringify({ t, changed, r, view: mpView(t, input.me, now) }));
