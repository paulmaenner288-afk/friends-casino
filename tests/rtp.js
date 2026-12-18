// Exakte Auszahlungsquoten aller Automaten (dauert etwas).
// Terminal: /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/rtp.js
import { MACHINES, MACHINE_ORDER, exactStats, strips } from '../js/games/slots-logic.js';

const pct = (x) => (x * 100).toFixed(3) + ' %';
for (const id of MACHINE_ORDER) {
  const m = MACHINES[id];
  const t0 = Date.now();
  const s = exactStats(m);
  print(`${m.name}: RTP ${pct(s.rtp)}  (Grundspiel ${pct(s.baseRtp)}, Freispiele ${pct(s.featureRtp)})`);
  print(`   Trefferquote ${pct(s.hitRate)}, Freispiele alle ${s.triggerEvery.toFixed(0)} Spins, Wert je Bonus ${Object.entries(s.featureValue).map(([k, v]) => `${k}× → ${v.toFixed(1)}× Einsatz`).join(', ')}`);
  print(`   Freispiel: E[w] ${s.freeSpin.Ew.toFixed(3)}, E[c] ${s.freeSpin.Ec.toFixed(3)}, Nachschlag ${pct(s.freeSpin.q)}, Spezial ${s.freeSpin.Eexp.toFixed(3)}  · Bänder ${strips(m).map((x) => x.length).join('/')} · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (m.rtp !== null && Math.abs(m.rtp - s.rtp) > 0.00005) print(`   !! eingetragen ist ${m.rtp}, exakt ${s.rtp.toFixed(5)}`);
}
