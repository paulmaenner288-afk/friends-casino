// Regeln & Fairness: wie gemischt wird und wie hoch die Auszahlungsquoten sind.

import { el } from '../util.js';
import { MACHINES, MACHINE_ORDER, triggerChance } from '../games/slots-logic.js';
import { rtp as scratchRtp } from '../games/scratch-logic.js';
import { GAMBLE_CAP } from '../games/gamble-logic.js';

export function mount(root) {
  const pct = (x) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
  const slotRows = MACHINE_ORDER.map((id) => {
    const m = MACHINES[id];
    return [`🎰 ${m.name}`, pct(m.rtp), `${m.kind}: ${m.tag}. ${m.feature.name} – im Schnitt alle ${Math.round(1 / triggerChance(m))} Spins. Die Quote enthält die Freispiele und ist exakt über jede Walzenstellung nachgerechnet.`];
  });
  const rows = [
    ...slotRows,
    ['🃏 Blackjack', '≈ 99,5 % (mit guter Strategie)', '6 Decks, Dealer zieht bis 16 und steht ab 17, Blackjack zahlt 3:2, Double Down auf zwei Karten, Split bis 4 Hände, geteilte Asse bekommen je eine Karte.'],
    ['♠️ Poker', '100 % (keine Gebühr)', 'Texas Hold’em No-Limit gegen Computer-Gegner. Gewinner nach offiziellen Handrängen, Side-Pots bei All-in, gleiche Hände teilen den Pot.'],
    ['🎡 Roulette', pct(36 / 37), 'Europäisch mit einer Null. Zahl 35:1, Dutzend/Kolonne 2:1, Rot/Schwarz, Gerade/Ungerade, 1–18/19–36 je 1:1. Bei Null verlieren Außenwetten.'],
    ['🎟️ Rubbellos', pct(scratchRtp()), '3 gleiche Symbole gewinnen. Der Ausgang steht beim Kauf fest, Rubbeln deckt nur auf.'],
    ['🪙 Coin Flip', '100 %', 'Echte 50:50-Chance, Gewinn verdoppelt den Einsatz.'],
    ['🎲 Risiko', '100 %', `Nach einem Gewinn: Rot/Schwarz (×2, Chance 1/2), richtige Farbe (×4, Chance 1/4) oder Risikoleiter (1 Stufe ×2 mit 1/2, 2 Stufen ×4 mit 1/4). Jede Karte kommt aus einem frisch gemischten 52er-Deck. Höchstens bis zum ${GAMBLE_CAP}-Fachen.`],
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
      el('h2', 'Freispiele'),
      el('ul.rules-list',
        el('li', '3 oder mehr Scatter-Symbole irgendwo auf den Walzen bringen 10 Freispiele mit dem Einsatz, der sie ausgelöst hat.'),
        el('li', 'Danach dreht das Upgrade-Rad: Bei 3 Scatter zeigen 2 von 8 Feldern 20 Freispiele, bei 4 Scatter 4 von 8, bei 5 Scatter alle.'),
        el('li', 'Jeder Automat hat eine eigene Freispiel-Funktion: wachsender Multiplikator, Spezialsymbol, Kronen-Multiplikatoren oder Münzen.'),
        el('li', 'Verlässt du den Automaten mitten in den Freispielen, werden die restlichen Spins mit denselben Chancen automatisch zu Ende gespielt.'))),
    el('section.panel',
      el('h2', 'Chips'),
      el('ul.rules-list',
        el('li', 'Start mit 10.000 Chips.'),
        el('li', 'Einmal am Tag: Glücksrad mit 500 bis 5.000 Chips (jedes Feld gleich wahrscheinlich).'),
        el('li', 'Unter 100 Chips? Einmal pro Stunde gibt es 1.000 Rettungs-Chips.'),
        el('li', 'Chips sind reine Spielwährung: Sie können nicht gekauft, verkauft oder ausgezahlt werden.'))),
  );
}
