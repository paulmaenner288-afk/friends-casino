// Angeln: Ein Wurf, ein Fang. Was anbeißt, wird vor dem Auswerfen aus der Tabelle der Angelstelle gezogen
// (w von 10.000). Jede Stelle zahlt genau 96 % aus, nur das Risiko ist verschieden.

import { pickWeighted } from '../rng.js';

export const RTP = 0.96;
export const SPOTS = {
  shore: {
    name: 'Ufer', risk: 'ruhig', fish: [
      { id: 'stiefel', icon: '🥾', name: 'Alter Stiefel', x: 0, w: 1420, junk: true, say: 'Größe 43, leider nur der linke.' },
      { id: 'alge', icon: '🌿', name: 'Wasserpflanze', x: 0, w: 1300, junk: true, say: 'Sehr grün. Sehr nass.' },
      { id: 'sardine', icon: '🐟', name: 'Sardine', x: 0.5, w: 2600, say: 'Klein, aber stolz.' },
      { id: 'garnele', icon: '🦐', name: 'Garnele', x: 1, w: 1800, say: 'Winkt mit allen zehn Beinen.' },
      { id: 'krabbe', icon: '🦀', name: 'Krabbe', x: 1.5, w: 1400, say: 'Geht nur seitwärts nach Hause.' },
      { id: 'barsch', icon: '🐠', name: 'Buntbarsch', x: 2, w: 1200, say: 'Passt farblich perfekt ins Casino.' },
      { id: 'kroete', icon: '🐢', name: 'Schildkröte', x: 5, w: 240, say: 'Hat es überhaupt nicht eilig.' },
      { id: 'goldkarpfen', icon: '🏆', name: 'Goldener Karpfen', x: 20, w: 40, say: 'Der glänzt ja wirklich!' },
    ],
  },
  lake: {
    name: 'See', risk: 'spannend', fish: [
      { id: 'socke', icon: '🧦', name: 'Einzelne Socke', x: 0, w: 2400, junk: true, say: 'Hier landen sie also alle.' },
      { id: 'dose', icon: '🥫', name: 'Leere Dose', x: 0, w: 2240, junk: true, say: 'Ab in die gelbe Tonne damit.' },
      { id: 'ente', icon: '🦆', name: 'Quietscheente', x: 0.5, w: 1600, say: 'Quietscht vorwurfsvoll.' },
      { id: 'forelle', icon: '🐟', name: 'Forelle', x: 1, w: 1600, say: 'Springt gleich wieder zurück.' },
      { id: 'krebs', icon: '🦞', name: 'Flusskrebs', x: 2, w: 1200, say: 'Vorsicht, zwickt!' },
      { id: 'kugelfisch', icon: '🐡', name: 'Kugelfisch', x: 3, w: 800, say: 'Leicht aufgeblasener Typ.' },
      { id: 'frosch', icon: '🐸', name: 'Froschkönig', x: 10, w: 140, say: 'Küssen auf eigene Gefahr.' },
      { id: 'nixe', icon: '🧜‍♀️', name: 'Nixe', x: 50, w: 20, say: 'Sie winkt und taucht wieder ab.' },
    ],
  },
  sea: {
    name: 'Hochsee', risk: 'wild', fish: [
      { id: 'flasche', icon: '🍾', name: 'Leere Flaschenpost', x: 0, w: 3400, junk: true, say: 'Der Zettel fehlt.' },
      { id: 'muschel', icon: '🐚', name: 'Leere Muschel', x: 0, w: 3335, junk: true, say: 'Immerhin rauscht sie.' },
      { id: 'tintenfisch', icon: '🦑', name: 'Tintenfisch', x: 1, w: 1700, say: 'Hinterlässt ein paar Kleckse.' },
      { id: 'krake', icon: '🐙', name: 'Krake', x: 2.5, w: 1000, say: 'Gibt dir acht Hände.' },
      { id: 'hai', icon: '🦈', name: 'Kleiner Hai', x: 5, w: 480, say: 'Tut nichts, will nur schwimmen.' },
      { id: 'wal', icon: '🐳', name: 'Blauwal', x: 25, w: 80, say: 'Das Boot liegt jetzt etwas schief.' },
      { id: 'nessie', icon: '🦕', name: 'Nessie', x: 200, w: 5, say: 'Das glaubt dir kein Mensch!' },
    ],
  },
};
export const ALL = Object.entries(SPOTS).flatMap(([spot, s]) => s.fish.map((f) => ({ ...f, spot })));
export const total = (spot) => SPOTS[spot].fish.reduce((s, f) => s + f.w, 0);
export const rtp = (spot) => SPOTS[spot].fish.reduce((s, f) => s + f.w * f.x, 0) / total(spot);
export const cast = (spot) => pickWeighted(SPOTS[spot].fish);
/** Wie viele verschiedene Fänge stehen im Fangbuch? */
export const caught = (book) => ALL.filter((f) => book && book[f.id] > 0).length;
