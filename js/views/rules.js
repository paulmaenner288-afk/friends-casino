// Regeln & Fairness: wie gemischt wird und wie hoch die Auszahlungsquoten sind.

import { el } from '../util.js';
import { exactRTP } from '../games/slots-logic.js';
import { rtp as scratchRtp } from '../games/scratch-logic.js';

export function mount(root) {
  const pct = (x) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
  const rows = [
    ['🎰 Slots', pct(exactRTP().rtp), '5 Walzen, 10 Linien. Gewinne zählen von links, Wild ersetzt jedes Symbol. 5× 7er oder 5× Wild = JACKPOT.'],
    ['🃏 Blackjack', '≈ 99,5 % (mit guter Strategie)', '6 Decks, Dealer zieht bis 16 und steht ab 17, Blackjack zahlt 3:2, Double Down auf zwei Karten, Split bis 4 Hände, geteilte Asse bekommen je eine Karte.'],
    ['♠️ Poker', '100 % (keine Gebühr)', 'Texas Hold’em No-Limit gegen Computer-Gegner. Gewinner nach offiziellen Handrängen, Side-Pots bei All-in, gleiche Hände teilen den Pot.'],
    ['🎡 Roulette', pct(36 / 37), 'Europäisch mit einer Null. Zahl 35:1, Dutzend/Kolonne 2:1, Rot/Schwarz, Gerade/Ungerade, 1–18/19–36 je 1:1. Bei Null verlieren Außenwetten.'],
    ['🎟️ Rubbellos', pct(scratchRtp()), '3 gleiche Symbole gewinnen. Der Ausgang steht beim Kauf fest, Rubbeln deckt nur auf.'],
    ['🪙 Coin Flip', '100 %', 'Echte 50:50-Chance, Gewinn verdoppelt den Einsatz.'],
  ];
  root.append(
    el('div.page-head', el('h1.page-title', '📜 Regeln & Fairness'), el('p.page-sub', 'Alles mit offenen Karten – und nur zum Spaß.')),
    el('section.panel',
      el('h2', 'Wie wird gemischt?'),
      el('p', 'Alle Zufallsergebnisse kommen aus dem kryptografischen Zufallsgenerator deines Browsers (crypto.getRandomValues). Karten werden mit dem Fisher-Yates-Verfahren gemischt, Walzen, Kugel und Rad ziehen jedes Feld mit exakt der angegebenen Wahrscheinlichkeit. Die Animationen zeigen nur das Ergebnis – sie beeinflussen es nicht.')),
    el('section.panel',
      el('h2', 'Auszahlungsquoten'),
      el('div.rules-table', rows.map(([g, q, d]) => el('div.rules-row', el('b', g), el('span.rules-q', q), el('p', d))))),
    el('section.panel',
      el('h2', 'Chips'),
      el('ul.rules-list',
        el('li', 'Start mit 10.000 Chips.'),
        el('li', 'Einmal am Tag: Glücksrad mit 500 bis 5.000 Chips (jedes Feld gleich wahrscheinlich).'),
        el('li', 'Unter 100 Chips? Einmal pro Stunde gibt es 1.000 Rettungs-Chips.'),
        el('li', 'Chips sind reine Spielwährung: Sie können nicht gekauft, verkauft oder ausgezahlt werden.'))),
  );
}
