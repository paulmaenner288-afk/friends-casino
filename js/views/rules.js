// Regeln & Fairness: wie gemischt wird und wie hoch die Auszahlungsquoten sind.

import { el } from '../util.js';
import { withIcon } from '../ui.js';
import { MACHINES, MACHINE_ORDER, triggerChance } from '../games/slots-logic.js';
import { rtp as scratchRtp } from '../games/scratch-logic.js';
import { GAMBLE_CAP } from '../games/gamble-logic.js';
import { INFO } from '../games/catalog.js';
import { GAMES, CATEGORIES, maxBet } from '../state.js';
import { HOWTO, howtoBody } from '../howto.js';
import { REWARDS } from '../streaks-logic.js';
import { TASKS, ITEMS, PAID_PER_DAY, CHEST_MIN, CHEST_MAX, ITEM_PCT } from '../tour-logic.js';
import * as MC from '../casino/logic.js';

export function mount(root) {
  const fmtN = (n) => n.toLocaleString('de-DE');
  const pct = (x) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
  const slotRows = MACHINE_ORDER.map((id) => {
    const m = MACHINES[id];
    return [`🎰 ${m.name}`, pct(m.rtp), `${m.kind}: ${m.tag}. ${m.feature.name} – im Schnitt alle ${Math.round(1 / triggerChance(m))} Spins. Die Quote enthält die Freispiele und ist exakt über jede Walzenstellung nachgerechnet.`];
  });
  const rows = [
    ...slotRows,
    ['🃏 Blackjack', '≈ 99,5 % (mit guter Strategie)', '6 Decks, Dealer zieht bis 16 und steht ab 17, Blackjack zahlt 3:2, Double Down auf zwei Karten, Split bis 4 Hände, geteilte Asse bekommen je eine Karte.'],
    ['♠️ Poker', '100 % (keine Gebühr)', 'Texas Hold’em No-Limit gegen Computer-Gegner oder mit 2–6 Freunden. Gewinner nach offiziellen Handrängen, Side-Pots bei All-in, gleiche Hände teilen den Pot. Am Freundes-Tisch mischt und verteilt der Server, jeder sieht nur seine eigenen Karten; Blinds 1/100 des Buy-ins, 30 Sekunden pro Zug (danach automatisch Check oder Fold), Aufstehen zahlt den Stack sofort aus. Schilder zeigen Dealer, Small Blind und Big Blind, eine Ansage in der Tischmitte erklärt jeden Zug.'],
    ['🎡 Roulette', pct(36 / 37), 'Europäisch mit einer Null. Zahl 35:1, Dutzend/Kolonne 2:1, Rot/Schwarz, Gerade/Ungerade, 1–18/19–36 je 1:1. Bei Null verlieren Außenwetten.'],
    ['🎟️ Rubbellos', pct(scratchRtp()), '3 gleiche Symbole gewinnen. Der Ausgang steht beim Kauf fest, Rubbeln deckt nur auf.'],
    ['🪙 Coin Flip', '100 %', 'Echte 50:50-Chance, Gewinn verdoppelt den Einsatz.'],
    ...Object.keys(CATEGORIES).flatMap((cat) => Object.entries(GAMES).filter(([k, g]) => g.cat === cat && INFO[k]).map(([k, g]) => [`${g.icon} ${g.name}`, INFO[k].rtp, INFO[k].rule])),
    ['🎲 Risiko', '100 %', `Nach einem Gewinn: Rot/Schwarz (×2, Chance 1/2), richtige Farbe (×4, Chance 1/4) oder Risikoleiter (1 Stufe ×2 mit 1/2, 2 Stufen ×4 mit 1/4). Jede Karte kommt aus einem frisch gemischten 52er-Deck. Höchstens bis zum ${GAMBLE_CAP}-Fachen.`],
  ];
  root.append(
    el('div.page-head', el('h1.page-title', withIcon('📜 Regeln & Fairness')), el('p.page-sub', 'Alles mit offenen Karten – und nur zum Spaß.')),
    el('section.panel',
      el('h2', 'Wie wird gemischt?'),
      el('p', 'Alle Zufallsergebnisse kommen aus dem kryptografischen Zufallsgenerator deines Browsers (crypto.getRandomValues). Karten werden mit dem Fisher-Yates-Verfahren gemischt, Walzen, Kugel und Rad ziehen jedes Feld mit exakt der angegebenen Wahrscheinlichkeit. Die Animationen zeigen nur das Ergebnis – sie beeinflussen es nicht.')),
    el('section.panel',
      el('h2', 'So funktionieren die Spiele'),
      el('p.page-sub', 'Ziel, Ablauf und ein Beispiel – tippe ein Spiel an.'),
      el('div.howto-list', Object.keys(CATEGORIES).flatMap((cat) => Object.entries(GAMES).filter(([k, g]) => g.cat === cat && HOWTO[k]).map(([k, g]) =>
        el('details.howto-item', el('summary', `${g.icon} ${g.name}`, el('small', HOWTO[k].goal)), howtoBody(k)))))),
    el('section.panel',
      el('h2', 'Auszahlungsquoten'),
      el('div.rules-table', rows.map(([g, q, d]) => el('div.rules-row', el('b', g), el('span.rules-q', q), el('p', d))))),
    el('section.panel',
      el('h2', '🔥 Serien'),
      el('ul.rules-list',
        el('li', 'Coin Flip, Hi-Lo, Roulette, Blackjack, Börse und Dice zählen, wie oft du in Folge richtig liegst. Jedes Spiel hat seine eigene Serie und seinen eigenen Rekord.'),
        el('li', 'Gewonnen zählt +1, verloren setzt die Serie auf 0, unentschieden ändert nichts.'),
        el('li', 'Damit die Rekorde vergleichbar sind, zählen beim Dice nur Würfe mit höchstens 50 % Chance und beim Hi-Lo nur Tipps mit höchstens 60 %. Beim Roulette zählt eine Runde mit genau einer Wette auf Rot/Schwarz, Gerade/Ungerade oder 1–18/19–36. Alles andere lässt die Serie, wie sie ist.'),
        el('li', 'Beim Blackjack zählt die ganze Runde: Bekommst du mehr zurück, als du gesetzt hast, ist sie gewonnen.'),
        el('li', 'Serien laufen nie ab. Du kannst jederzeit aufhören und Tage später weitermachen.'),
        el('li', 'Eine Serie ist reiner Zufall: Sie ändert keine Gewinnchance und bringt keine Chips. Fünfmal in Folge klappt beim Münzwurf in 1 von 32 Fällen, zwölfmal in 1 von 4.096.'),
        el('li', `Belohnungen sind nur Optik: ${REWARDS.map((r) => `ab ${r.need} in Folge der Rahmen „${r.frameName}“, der Titel „${r.titleName}“ und die ${r.coinName}`).join('; ')}.`))),
    el('section.panel', { dataset: { part: 'meincasino' } },
      el('h2', '🏗️ Mein Casino'),
      el('ul.rules-list',
        el('li', `Das Gründen ist kostenlos, gebaut wird mit deinen Chips: ${MC.partSections(1).length} Abschnitte mit ${MC.progress(null).all} Ausbauten, zusammen genau ${fmtN(MC.TOTAL)} Chips.`),
        el('li', 'Es gibt keine Wartezeiten und keine Zusatzaufgaben. Wer genug Chips hat, darf sofort bauen, und ein neuer Abschnitt öffnet sich in dem Moment, in dem du ihn bezahlst.'),
        el('li', `Jede Attraktion und jede Deko bringt feste Chips pro Stunde; die Zahl steht vor dem Kauf dabei. Die Kasse sammelt ${MC.BASE_HOURS} Stunden lang, auch wenn du weg bist. Jede eingestellte Person macht ${MC.STAFF_HOURS} Stunden mehr daraus. Ist die Kasse voll, kommt nichts mehr dazu, es geht aber auch nichts verloren.`),
        el('li', `Eigene Runden locken Gäste an: Jede bringt so viel wie ${MC.PLAY_MINUTES} Minuten Einnahmen (mindestens ${MC.PLAY_MIN} Chips), für höchstens ${MC.PLAY_ROUNDS} Runden am Tag. Welches Spiel, welcher Einsatz und ob du gewinnst, ist dabei egal.`),
        el('li', 'Farben, Licht und Umstellen kosten nichts. Verkaufen kann man nichts.'),
        el('li', 'Der Casino-Wert ist alles, was du hineingesteckt hast. Dafür gibt es eine eigene Rangliste, und in der Tageswertung zählt Bauen nicht als Verlust.'),
        el('li', 'Wer zu Besuch kommt, sieht dein Haus und seinen Namen, aber nicht deine Kasse, und kann nichts verändern.'),
        el('li', 'Dein Casino ändert keine Gewinnchance in den Spielen.')),
      el('div.rules-table', MC.partSections(1).map((s) => {
        const sec = MC.SECTIONS[s];
        const hour = MC.thingsOf(s).reduce((n, x) => n + x.hour[x.hour.length - 1], 0);
        return el('div.rules-row', el('b', `${sec.icon} ${sec.name}`), el('span.rules-q', `${fmtN(MC.sectionCost(s))} Chips`),
          el('p', `${sec.price ? `Eröffnung ${fmtN(sec.price)}, danach ` : ''}${MC.sectionSteps(s) - (sec.price ? 1 : 0)} Ausbauten. Komplett ausgebaut bringt der Abschnitt ${fmtN(hour)} Chips pro Stunde.`));
      }))),
    el('section.panel',
      el('h2', '🧭 Casino-Tour'),
      el('ul.rules-list',
        el('li', `Eine Tour führt dich durch 5 zufällige Spiele mit je einer kleinen Aufgabe. Es gibt ${TASKS.length} Aufgaben, und jede klappt auch mit dem kleinsten Einsatz. Die Reihenfolge ist egal.`),
        el('li', 'Du kannst jederzeit aufhören und später weitermachen. Eine Aufgabe pro Tour darfst du tauschen.'),
        el('li', `Am Ende wartet eine Schatzkiste mit ${fmtN(CHEST_MIN)} bis ${fmtN(CHEST_MAX)} Chips (in Hunderterschritten, jeder Betrag gleich wahrscheinlich). Mit ${ITEM_PCT} % Chance liegt eines von ${ITEMS.length} Sammelstücken fürs Profil dabei – immer eines, das dir noch fehlt.`),
        el('li', `Chips und Sammelstücke gibt es für höchstens ${PAID_PER_DAY} Touren am Tag, weitere Touren sind nur zum Spaß.`),
        el('li', 'Die Einsätze in den Spielen sind ganz normale Einsätze mit den üblichen Gewinnchancen.'))),
    el('section.panel',
      el('h2', 'Freispiele'),
      el('ul.rules-list',
        el('li', '3 oder mehr Scatter-Symbole irgendwo auf den Walzen bringen 10 Freispiele mit dem Einsatz, der sie ausgelöst hat.'),
        el('li', 'Danach dreht das Upgrade-Rad: Bei 3 Scatter zeigen 2 von 8 Feldern 20 Freispiele, bei 4 Scatter 4 von 8, bei 5 Scatter alle.'),
        el('li', 'Jeder Automat hat eine eigene Freispiel-Funktion: wachsender Multiplikator, Spezialsymbol, Kronen-Multiplikatoren oder Münzen.'),
        el('li', 'Glücksmuster: Zu Beginn der Freispiele wird eines der Muster des Automaten ausgelost (bei Wege- und Überall-Automaten eine der 10 Standardlinien). Liegen darauf 3 oder mehr gleiche Symbole von links – Wild zählt mit, Scatter nicht –, zählt der ganze Dreh mehrfach: erster Treffer ×2, zweiter ×3, dritter ×4 und so weiter. Die Quoten oben enthalten das Glücksmuster.'),
        el('li', 'Nach jedem Gewinn-Dreh steht der Gesamtgewinn groß auf den Walzen; am Ende der Freispiele zeigt eine Übersicht den Gesamtgewinn aller Freispiele.'),
        el('li', 'Verlässt du den Automaten mitten in den Freispielen, werden die restlichen Spins mit denselben Chancen automatisch zu Ende gespielt.'))),
    el('section.panel',
      el('h2', 'Einsätze & Auto-Spiel'),
      el('ul.rules-list',
        el('li', 'Neben den festen Stufen kannst du über „✎“ jeden eigenen Einsatz eingeben – höchstens so viel, wie du gerade hast.'),
        el('li', `Höchsteinsatz pro Runde: Slots ${fmtN(maxBet('slots'))}, Blackjack, Roulette, Coin Flip, die meisten Tischspiele und Minigames ${fmtN(maxBet('roulette'))}, Video-Poker, Plinko, Münzschieber, Keno, Bingo und Angeln ${fmtN(maxBet('keno'))}, Let It Ride ${fmtN(maxBet('letitride'))} (drei Einsätze), Lotto ${fmtN(maxBet('lotto'))}. Beim Poker bestimmt ihr das Buy-in selbst, Duelle haben feste Einsätze.`),
        el('li', 'Gewinne werden immer auf ganze Chips abgerundet.'),
        el('li', 'Auto-Spiel (Slots, Dice, Plinko, Keno und weitere): 10, 25, 50, 100 Runden oder bis Stopp. Es hält bei Freispielen, wenn die Chips nicht mehr reichen, beim Verlassen des Spiels und – wenn du willst – bei einem großen Gewinn an.'),
        el('li', 'Verlässt du ein Spiel mitten in einer Runde, wird sie fair zu Ende gerechnet: offene Entscheidungen bekommen die vorsichtigste Wahl (z. B. auszahlen statt weiterspielen, passen statt mitgehen).'))),
    el('section.panel',
      el('h2', 'Chips'),
      el('ul.rules-list',
        el('li', 'Start mit 10.000 Chips.'),
        el('li', 'Einmal am Tag: Glücksrad mit 500 bis 5.000 Chips (jedes Feld gleich wahrscheinlich).'),
        el('li', `Casino-Tour: Schatzkiste mit ${fmtN(CHEST_MIN)} bis ${fmtN(CHEST_MAX)} Chips, höchstens ${PAID_PER_DAY}-mal am Tag.`),
        el('li', 'Mein Casino: Die Einnahmen aus deiner Kasse kannst du jederzeit abholen.'),
        el('li', 'Unter 100 Chips? Alle 30 Minuten gibt es 5.000 Rettungs-Chips. Was in der Kasse deines Casinos liegt, zählt dabei mit.'),
        el('li', 'Chips sind reine Spielwährung: Sie können nicht gekauft, verkauft oder ausgezahlt werden.'))),
  );
}
