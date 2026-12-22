// Mein Casino im Spielstand: gründen, bauen, Kasse leeren. Jede Buchung ändert Chips und Casino
// gemeinsam im Speicher und wird mit EINEM Speichervorgang festgehalten – ein Neuladen mittendrin
// kann also weder doppelt abbuchen noch doppelt gutschreiben.

import * as st from '../state.js';
import * as L from './logic.js';
import { localDay } from '../util.js';

export const casino = () => (st.player() ? st.player().casino : null);

function changed(info = {}) {
  st.emit('casino', info);
}

/** Casino gründen (einmalig, kostenlos). → true oder false */
export function found(name) {
  const S = st.player();
  if (!S || S.casino || !L.cleanCasinoName(name)) return false;
  S.casino = L.newCasino(name);
  st.save();
  changed({ founded: true });
  st.emit('stats', S);
  return true;
}

export function rename(name) {
  const c = casino();
  const n = L.cleanCasinoName(name);
  if (!c || !n) return false;
  c.n = n;
  st.save();
  changed({ renamed: true });
  return true;
}

/** Bauen oder ausbauen und bezahlen. → { id, level, cost } oder null (zu teuer, schon fertig, Abschnitt zu) */
export function buy(id, opts = {}) {
  const S = st.player();
  const c = casino();
  if (!c || !L.canBuild(c, id)) return null;
  const cost = L.nextCost(c, id);
  if (S.chips < cost || !L.build(c, id, opts)) return null;
  st.casinoMoney(-cost);
  const r = { id, level: L.level(c, id), cost };
  changed({ built: [id], ...r });
  st.emit('stats', S);
  return r;
}

/** Nächsten Abschnitt eröffnen und bezahlen. → { s, cost } oder null */
export function openSection() {
  const S = st.player();
  const c = casino();
  const s = c ? L.nextSection(c) : -1;
  if (s < 0) return null;
  const cost = L.SECTIONS[s].price;
  if (S.chips < cost || !L.openNext(c)) return null;
  st.casinoMoney(-cost);
  changed({ opened: s, cost });
  st.emit('stats', S);
  return { s, cost };
}

/** Alles kaufen, was in einem offenen Abschnitt noch fehlt (nur, wenn die Chips für alles reichen). */
export function buyRest(s) {
  const S = st.player();
  const c = casino();
  if (!c) return null;
  const { cost, steps, list } = L.restOf(c, s);
  if (!steps || S.chips < cost) return null;
  for (const id of list) L.build(c, id);
  st.casinoMoney(-cost);
  const ids = [...new Set(list)];
  changed({ built: ids, bulk: true, cost });
  st.emit('stats', S);
  return { ids, steps, cost };
}

/** Kasse leeren. Die Anzeige oben zählt erst mit st.release() hoch. → Chips */
export function collectTill() {
  const c = casino();
  if (!c) return 0;
  const chips = L.collect(c);
  if (chips < 1) return 0;
  st.casinoMoney(chips, { hold: true });
  changed({ collected: chips });
  return chips;
}

export function moveTo(id, spot) {
  const c = casino();
  if (!c || !L.move(c, id, spot)) return false;
  st.save();
  changed({ moved: id });
  return true;
}
export function recolor(id, color) {
  const c = casino();
  if (!c || !L.paint(c, id, color)) return false;
  st.save();
  changed({ painted: id });
  return true;
}
export function relight(s, color) {
  const c = casino();
  if (!c || !L.light(c, s, color)) return false;
  st.save();
  changed({ lit: s });
  return true;
}

/** Eröffnungsfeier: genau einmal je fertigem Teil. → true, wenn jetzt gefeiert werden soll */
export function startParty(part = 1) {
  const c = casino();
  if (!c || c.p >= part || !L.partDone(c, part)) return false;
  c.p = part;
  st.save();
  st.emit('stats', st.player());
  return true;
}

let off = null;
/** Eigenes Spielen lockt Gäste an (jedes Spiel, jeder Einsatz, höchstens PLAY_ROUNDS am Tag). */
export function initCasino() {
  if (off) return;
  off = st.on('play', () => {
    const c = casino();
    if (!c) return;
    const chips = L.addRound(c, localDay());
    if (!chips) return;
    st.save();
    changed({ guest: chips });
  });
}
export const stopCasino = () => { if (off) { off(); off = null; } };
