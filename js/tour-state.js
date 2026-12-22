// Casino-Tour im Spielstand: starten, Fortschritt zählen, tauschen, Schatzkiste öffnen.

import * as st from './state.js';
import * as T from './tour-logic.js';
import { localDay } from './util.js';

export const tour = () => (st.player() ? st.player().tour : null);
export const tours = () => (st.player() ? st.player().tours : T.cleanTours(null));

/** Wie viele Touren bringen heute noch Chips? */
export function paidLeft() {
  const s = tours();
  return Math.max(0, T.PAID_PER_DAY - (s.d === localDay() ? s.paid : 0));
}

function changed(info = {}) {
  st.save();
  st.emit('tour', info);
}

export function startTour() {
  const S = st.player();
  if (S.tour) return S.tour;
  S.tour = T.newTour(S.tours.last);
  changed({ started: true });
  return S.tour;
}

export function swapTask(i) {
  const t = tour();
  if (!t || !T.swap(t, i)) return false;
  changed({ swapped: i });
  return true;
}

/** Tour ohne Belohnung beenden (danach darf man jederzeit eine neue starten). */
export function dropTour() {
  const S = st.player();
  if (!S.tour) return;
  S.tour = null;
  changed({ dropped: true });
}

/** Schatzkiste öffnen: genau einmal je fertiger Tour. → { chips, item, n } oder null */
export function openChest() {
  const S = st.player();
  const t = S && S.tour;
  if (!t || !T.isComplete(t)) return null;
  const s = S.tours;
  const day = localDay();
  if (s.d !== day) { s.d = day; s.paid = 0; }
  const c = T.chest(s.paid, s.items);
  if (c.chips) s.paid++;
  if (c.item) s.items = [...s.items, c.item];
  s.n++;
  s.last = t.t.map((id) => T.taskById(id).game);
  S.tour = null;
  // Anzeige zurückhalten, bis die Kiste aufgegangen ist (release() im Dialog).
  if (c.chips) st.give(c.chips, { hold: true });
  changed({ opened: true });
  return { ...c, n: s.n };
}

let off = null;
/** Mitzählen: Runden und Ereignisse aller Spiele. */
export function initTour() {
  if (off) return;
  const onEvent = (e) => {
    const t = tour();
    const r = t && T.applyEvent(t, e);
    if (r) changed(r);
  };
  const a = st.on('play', (e) => onEvent({ ...e, type: 'play' }));
  const b = st.on('note', (e) => onEvent({ ...e, type: 'note' }));
  off = () => { a(); b(); off = null; };
}
export const stopTour = () => off && off();
