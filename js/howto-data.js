// Spielerklärungen („So geht's“): Ziel, Ablauf und ein Gewinn-Beispiel für jedes Spiel.
// Reine Daten (auch für die Tests); die Anzeige steckt in howto.js.

import { GAMES } from './state.js';

export const HOWTO = {
  slots: {
    goal: 'Gleiche Symbole von links nach rechts auf einer Gewinnlinie sammeln.',
    steps: ['Einsatz wählen und auf SPIN drücken.', 'Die Walzen halten an – liegen mindestens 3 gleiche Symbole ab der ersten Walze auf einer Linie, gibt es Chips. Wild ersetzt jedes normale Symbol.', '3 Scatter-Symbole irgendwo bringen 10 Freispiele. Dabei wird ein Glücksmuster ausgelost: Jeder Treffer darauf multipliziert den ganzen Dreh – ×2, dann ×3, ×4 …'],
    example: 'Einsatz 100 bei 10 Linien = 10 pro Linie. Drei Kirschen auf einer Linie zahlen 3× → 30 Chips. Liegen sie in den Freispielen auf dem Glücksmuster, zählt der ganze Dreh doppelt.',
  },
  blackjack: {
    goal: 'Näher an 21 Punkte kommen als der Dealer – ohne über 21 zu gehen.',
    steps: ['Einsatz setzen, du und der Dealer bekommen je zwei Karten.', 'Zahlenkarten zählen ihren Wert, Bube/Dame/König 10, das Ass 1 oder 11.', 'Karte ziehen (Hit) oder stehen bleiben (Stand). Double = Einsatz verdoppeln und genau eine Karte. Split = ein Paar in zwei Hände teilen.', 'Der Dealer zieht bis 16 und bleibt ab 17 stehen.'],
    example: 'Du hast 19, der Dealer endet mit 18 → du bekommst deinen Einsatz doppelt zurück. Ass + Zehn zu Beginn ist Blackjack und zahlt 3:2.',
    streak: 'Jede gewonnene Runde zählt +1, eine verlorene setzt die Serie auf 0, Unentschieden ändert nichts. Nach einem Split zählt die ganze Runde.',
  },
  poker: {
    goal: 'Mit den besten 5 Karten aus deinen 2 eigenen und 5 Gemeinschaftskarten den Pot gewinnen – oder alle anderen zum Aussteigen bringen.',
    steps: ['Jeder bekommt 2 verdeckte Karten. Small Blind und Big Blind sind Pflichteinsätze, damit es etwas zu gewinnen gibt; der Dealer-Knopf wandert jede Hand weiter.', 'Setzrunden: Fold (aussteigen), Check (schieben, wenn niemand gesetzt hat), Call (mitgehen), Bet/Raise (setzen/erhöhen).', 'Nacheinander kommen Flop (3 Karten), Turn (1) und River (1) offen in die Mitte – jeder darf sie nutzen.', 'Beim Showdown gewinnt die beste Hand. Steigen alle anderen aus, gewinnst du sofort.'],
    example: 'Du hast K♥ K♣, in der Mitte liegt ein dritter König → Drilling. Der Gegner hat nur ein Paar – der ganze Pot gehört dir.',
  },
  roulette: {
    goal: 'Vorhersagen, in welchem Feld die Kugel landet.',
    steps: ['Chips auf Zahlen oder Felder legen: einzelne Zahl, Rot/Schwarz, Gerade/Ungerade, 1–18/19–36, Dutzend oder Kolonne.', 'Drehen – die Kugel fällt in eine der 37 Zahlen (0 bis 36).', 'Jede Wette, die die Zahl enthält, gewinnt.'],
    example: '100 auf Rot, die Kugel fällt auf 23 (rot) → +100. 10 auf die 7 und die 7 fällt → 35:1, also +350.',
    streak: 'Setz genau eine Wette auf Rot/Schwarz, Gerade/Ungerade oder 1–18/19–36: gewonnen +1, verloren zurück auf 0. Andere Runden zählen nicht.',
  },
  scratch: {
    goal: 'Drei gleiche Symbole freirubbeln.',
    steps: ['Los kaufen.', 'Mit Finger oder Maus über die Felder rubbeln (oder „Alles aufdecken“).', 'Drei gleiche Symbole zahlen den Gewinn, der beim Symbol steht.'],
    example: 'Los für 100, du findest dreimal den Diamanten → der Diamant-Gewinn wird sofort gutgeschrieben.',
  },
  coinflip: {
    goal: 'Richtig raten, ob Kopf oder Zahl fällt.',
    steps: ['Einsatz wählen.', 'Kopf oder Zahl antippen – die Münze wird geworfen.', 'Richtig geraten verdoppelt den Einsatz.'],
    example: '200 auf Kopf, es fällt Kopf → du bekommst 400 zurück (+200).',
    streak: 'Jeder richtige Wurf in Folge zählt +1, ein falscher setzt die Serie auf 0.',
  },
  baccarat: {
    goal: 'Tippen, ob Spieler oder Bank näher an 9 Punkte kommt.',
    steps: ['Auf Spieler, Bank oder Unentschieden setzen.', 'Beide Seiten bekommen 2–3 Karten nach festen Regeln – du musst nichts entscheiden.', 'Gezählt wird nur die letzte Ziffer: 7 + 8 = 15 → 5 Punkte. Bilder und Zehnen zählen 0.'],
    example: '100 auf Spieler, Spieler hat 8, Bank 6 → +100. Bank zahlt 0,95:1, Unentschieden 8:1.',
  },
  videopoker: {
    goal: 'Mit einmal Tauschen die bestmögliche Pokerhand bilden – ab Bubenpaar gewinnst du.',
    steps: ['Einsatz setzen, du bekommst 5 Karten.', 'Karten antippen, die du behalten willst („Halten“).', 'Ziehen: Die anderen werden ersetzt, dann zahlt die Hand laut Tabelle.'],
    example: 'Du hältst zwei Damen und ziehst eine dritte → Drilling zahlt 3× deinen Einsatz.',
  },
  threecard: {
    goal: 'Mit 3 Karten den Dealer schlagen – oder bei Pair Plus einfach ein Paar oder besser bekommen.',
    steps: ['Ante setzen (optional zusätzlich Pair Plus).', 'Deine 3 Karten ansehen: Spielen (gleicher Einsatz noch einmal) oder Passen.', 'Der Dealer braucht mindestens Dame hoch, sonst zahlt nur die Ante.'],
    example: 'Du hast ein Paar Achten, der Dealer nur König hoch → Ante und Spiel-Einsatz zahlen je 1:1.',
  },
  caribbean: {
    goal: 'Mit 5 Karten eine bessere Pokerhand als der Dealer haben.',
    steps: ['Ante setzen, du bekommst 5 Karten, vom Dealer siehst du eine.', 'Mitgehen kostet die doppelte Ante – oder passen.', 'Der Dealer braucht mindestens Ass-König. Starke Hände zahlen extra, bis 100:1.'],
    example: 'Ante 50, du gehst mit 100 mit und hast eine Straße → Ante 1:1, Wette 4:1 = +450.',
  },
  letitride: {
    goal: 'Mit deinen 3 Karten und 2 Gemeinschaftskarten mindestens ein Paar Zehnen bilden.',
    steps: ['Drei gleiche Einsätze liegen auf dem Tisch.', 'Nach deinen 3 Karten und nach der ersten offenen Karte darfst du je einen Einsatz zurücknehmen – oder ihn laufen lassen.', 'Ab Paar Zehnen zahlt jeder verbliebene Einsatz laut Tabelle.'],
    example: 'Drei Buben auf der Hand: alles laufen lassen → Drilling zahlt 3:1 auf alle drei Einsätze.',
  },
  paigow: {
    goal: 'Aus 7 Karten zwei Hände bauen, die beide die Bank schlagen.',
    steps: ['Einsatz setzen, du bekommst 7 Karten (mit Joker).', 'Teile sie in eine 5er- und eine 2er-Hand – die 5er muss stärker sein. „Hausweg“ sortiert automatisch.', 'Beide Hände besser als die Bank: Gewinn. Eine besser: Einsatz zurück.'],
    example: 'Deine 5er hat eine Straße, deine 2er ein Paar Asse – beide schlagen die Bank → +0,95× Einsatz.',
  },
  hilo: {
    goal: 'Richtig tippen, ob die nächste Karte höher oder tiefer ist – und rechtzeitig auszahlen.',
    steps: ['Einsatz setzen, eine Karte liegt offen.', 'Höher oder Tiefer tippen. Seltene Tipps zahlen mehr.', 'Jeder Treffer erhöht den Gewinn. Auszahlen, bevor ein Fehler alles kostet.'],
    example: 'Auf eine 3 tippst du „höher“ (sehr wahrscheinlich, kleiner Faktor), dann auf einen König „tiefer“ → Gewinn wächst, dann auszahlen.',
    streak: 'Jeder richtige Tipp zählt +1, ein falscher setzt die Serie auf 0. Es zählen nur Tipps mit höchstens 60 % Chance (mit 🔥 markiert).',
  },
  war: {
    goal: 'Eine höhere Karte als der Dealer bekommen.',
    steps: ['Einsatz setzen, du und der Dealer bekommen je eine Karte.', 'Höhere Karte gewinnt 1:1.', 'Gleichstand: aufgeben (halber Einsatz zurück) oder in den Krieg ziehen (Einsatz verdoppeln, neue Karte).'],
    example: 'Du ziehst eine Dame, der Dealer eine 9 → +Einsatz.',
  },
  dragontiger: {
    goal: 'Tippen, ob Drache oder Tiger die höhere Karte bekommt.',
    steps: ['Auf Drache, Tiger oder Unentschieden setzen.', 'Jede Seite bekommt genau eine Karte. Ass ist die niedrigste, König die höchste.', 'Höhere Karte gewinnt 1:1, Unentschieden zahlt 11:1.'],
    example: '100 auf Tiger, Tiger zieht einen Buben, Drache eine 5 → +100.',
  },
  reddog: {
    goal: 'Die dritte Karte soll zwischen den ersten beiden liegen.',
    steps: ['Einsatz setzen, zwei Karten werden offen gelegt.', 'Die Lücke dazwischen bestimmt die Auszahlung – je kleiner, desto mehr. Du darfst verdoppeln.', 'Fällt die dritte Karte dazwischen, gewinnst du.'],
    example: '4 und 8 liegen (Lücke 3 → 2:1). Die 6 kommt → +2× Einsatz.',
  },
  andarbahar: {
    goal: 'Tippen, auf welcher Seite zuerst eine Karte mit dem Rang der Joker-Karte fällt.',
    steps: ['Eine Joker-Karte wird in die Mitte gelegt.', 'Auf Andar (links) oder Bahar (rechts) setzen.', 'Karten fallen abwechselnd links und rechts – die erste mit gleichem Rang entscheidet.'],
    example: 'Joker ist eine 7, du setzt auf Bahar, die nächste 7 landet rechts → +Einsatz.',
  },
  craps: {
    goal: 'Mit zwei Würfeln richtig auf das Ergebnis der Würfe setzen.',
    steps: ['Pass Line setzen und würfeln (Come-Out).', '7 oder 11 gewinnt sofort, 2, 3 oder 12 verliert. Jede andere Zahl wird der Point.', 'Jetzt weiter würfeln: Kommt der Point vor der 7, gewinnst du – kommt die 7 zuerst, verlierst du.'],
    example: 'Come-Out ist eine 6 (Point). Danach fällt eine 6 vor der 7 → Pass Line zahlt 1:1.',
  },
  sicbo: {
    goal: 'Auf das Ergebnis von drei Würfeln setzen.',
    steps: ['Felder wählen: Klein (4–10), Groß (11–17), bestimmte Summen, Paschs oder Drillinge.', 'Würfeln – alle drei Würfel fallen gleichzeitig.', 'Jedes passende Feld gewinnt laut Quote.'],
    example: '100 auf Groß, die Würfel zeigen 5 + 4 + 6 = 15 → +100.',
  },
  chuckaluck: {
    goal: 'Deine Zahl soll auf möglichst vielen der drei Würfel erscheinen.',
    steps: ['Auf eine Zahl von 1 bis 6 setzen.', 'Der Käfig dreht sich, drei Würfel fallen.', 'Je öfter deine Zahl erscheint, desto mehr: einmal 1:1, zweimal 2:1, dreimal 10:1.'],
    example: 'Du setzt auf die 4, es fallen 4, 4 und 2 → 2:1, also +2× Einsatz.',
  },
  wheel: {
    goal: 'Das Feld vorhersagen, auf dem das Rad stehen bleibt.',
    steps: ['Auf ×2, ×4, ×8, ×16, ×24 oder ×48 setzen.', 'Das Rad dreht sich und bleibt auf einem der 50 Felder stehen.', 'Trifft es dein Feld, zahlt es den angegebenen Faktor.'],
    example: '50 auf ×8, das Rad stoppt auf ×8 → 400 Chips.',
  },
  dice: {
    goal: 'Eine Zufallszahl von 0 bis 99,99 soll unter (oder über) deiner Grenze liegen.',
    steps: ['Mit dem Regler die Grenze und die Richtung wählen – das bestimmt Chance und Faktor.', 'Würfeln.', 'Liegt die Zahl auf der richtigen Seite, gewinnst du Einsatz × Faktor.'],
    example: 'Unter 50 → Chance 50 %, Faktor 1,98. Es fällt 31,07 → 100 werden zu 198.',
    streak: 'Jeder gewonnene Wurf zählt +1, ein verlorener setzt die Serie auf 0. Es zählen nur Würfe mit höchstens 50 % Chance.',
  },
  limbo: {
    goal: 'Der gezogene Multiplikator soll mindestens so hoch sein wie dein Ziel.',
    steps: ['Ziel-Multiplikator eingeben (z. B. 2,00×).', 'Spielen – eine Rakete fliegt bis zu einem zufälligen Multiplikator.', 'Erreicht sie dein Ziel, bekommst du Einsatz × Ziel.'],
    example: 'Ziel 3,00×, die Rakete erreicht 4,12× → 100 werden zu 300.',
  },
  stocks: {
    goal: 'Richtig tippen, ob der Aktienkurs am Ende höher oder tiefer steht als beim Start.',
    steps: ['Oben eine Aktie wählen und unten deinen Einsatz.', 'Laufzeit wählen: 10, 30 oder 60 Sekunden.', 'Auf „▲ Steigt“ oder „▼ Fällt“ tippen – die Runde startet sofort, die goldene Linie zeigt deinen Einstiegskurs.', 'Am Ende zählt nur der Schlusskurs: Liegt er auf deiner Seite der goldenen Linie, bekommst du das 1,94-Fache.'],
    example: '100 Chips auf „Steigt“, Einstieg 184,20, Schluss nach 30 s bei 185,05 → du bekommst 194 Chips.',
    streak: 'Jeder richtige Tipp zählt +1, ein falscher setzt die Serie auf 0.',
  },
  crash: {
    goal: 'Aussteigen, bevor die Kurve abstürzt.',
    steps: ['Einsatz setzen und starten – der Multiplikator steigt.', 'Jederzeit „Aussteigen“ drücken (oder Auto-Ausstieg festlegen).', 'Stürzt die Kurve vorher ab, ist der Einsatz weg.'],
    example: 'Du steigst bei 2,50× aus, die Kurve stürzt erst bei 7× ab → 100 werden zu 250.',
  },
  mines: {
    goal: 'Diamanten aufdecken und keine Bombe erwischen.',
    steps: ['Anzahl der Bomben wählen (mehr Bomben = größere Faktoren).', 'Felder antippen: Jeder Diamant erhöht deinen Gewinn.', 'Jederzeit auszahlen – eine Bombe kostet den Einsatz.'],
    example: '3 Bomben, du findest 4 Diamanten und zahlst bei ×1,68 aus → 100 werden zu 168.',
  },
  tower: {
    goal: 'Stockwerk für Stockwerk die sichere Tür finden.',
    steps: ['Schwierigkeit wählen und starten.', 'Auf jeder Ebene eine Tür wählen – hinter manchen lauert eine Falle.', 'Jede richtige Tür steigert den Faktor. Auszahlen jederzeit möglich.'],
    example: 'Stufe Leicht (4 Türen, 1 Falle): 3 Ebenen geschafft, dann auszahlen → dein Einsatz × Faktor der 3. Ebene.',
  },
  penalty: {
    goal: 'Möglichst viele Elfmeter hintereinander verwandeln.',
    steps: ['Einsatz und Gegner wählen: Manni aus der Kreisliga deckt eine Ecke, Titania eine ganze Seite, Krake Oktavia drei Ecken.', 'Anpfiff, dann auf eine der sechs Ecken im Tor tippen.', 'Jedes Tor erhöht den Faktor. Nach jedem Tor kannst du auszahlen; wird gehalten, ist der Einsatz weg.'],
    example: 'Gegen Titania triffst du dreimal und zahlst bei ×3,24 aus → 100 werden zu 324.',
  },
  safe: {
    goal: 'An jeder Tür das richtige Rad finden, bevor alle Alarmlampen leuchten.',
    steps: ['Tresor wählen: Sparschwein (4 Räder, 3 Versuche), Bankfach (4 Räder, 2 Versuche) oder Goldkammer (6 Räder, 2 Versuche).', 'Räder antippen. Das richtige öffnet die Tür, jedes falsche lässt eine Alarmlampe angehen.', 'Vor jeder neuen Tür kannst du auszahlen. Leuchten alle Lampen, ist der Einsatz weg.'],
    example: 'Im Bankfach zwei Türen geöffnet, dann bei ×3,84 ausgezahlt → 100 werden zu 384.',
  },
  balloon: {
    goal: 'Den Ballon so groß wie möglich aufpumpen und auszahlen, bevor er platzt.',
    steps: ['Einsatz wählen und den Ballon aufblasen.', 'Auf den Ballon oder die Pumpe tippen: Der Faktor steigt mit jedem Pumpstoß. Unter „Platz-Risiko“ steht, wie gefährlich der nächste ist.', 'Rechtzeitig auszahlen – platzt der Ballon, ist der Einsatz weg.'],
    example: 'Sieben Pumpstöße, dann bei ×2,00 ausgezahlt → 100 werden zu 200.',
  },
  diver: {
    goal: 'So tief wie möglich tauchen und Schätze sammeln, ohne den Hai zu treffen.',
    steps: ['Einsatz wählen und abtauchen.', 'In jeder Tiefe ein Versteck antippen. Hinter einem steckt der Hai, hinter den anderen ein Fund, der deinen Gewinn unterschiedlich stark erhöht.', 'Auftauchen kannst du nach jedem Fund. Trifft es den Hai, sind alle Funde weg.'],
    example: 'Funde ×1,3, ×1,2 und ×1,4 ergeben zusammen ×2,09 → 100 werden zu 209.',
  },
  wires: {
    goal: 'So viele harmlose Drähte wie möglich durchschneiden.',
    steps: ['Wählen, wie viele der acht Drähte heiß sind: 1, 2 oder 3.', 'Draht antippen und schneiden. Harmlose Drähte erhöhen den Faktor.', 'Jederzeit auszahlen. Erwischst du einen heißen Draht, gibt es Konfetti, aber keine Chips.'],
    example: 'Bei 2 heißen Drähten vier harmlose geschnitten, ausgezahlt bei ×4,48 → 100 werden zu 448.',
  },
  fishing: {
    goal: 'Etwas Großes an die Angel bekommen und das Fangbuch füllen.',
    steps: ['Einsatz und Angelstelle wählen: Ufer ist ruhig, See spannend, Hochsee wild.', 'Auswerfen und abwarten, was anbeißt. Jeder Fang hat einen festen Faktor.', 'Neue Fänge landen im Fangbuch. Zurück ins Wasser dürfen alle.'],
    example: 'Am See beißt ein Kugelfisch an (×3) → 100 werden zu 300. Eine einzelne Socke bringt nichts.',
  },
  chicken: {
    goal: 'Das Huhn sicher über möglichst viele Spuren bringen.',
    steps: ['Stufe wählen (höher = gefährlicher, aber mehr Gewinn) und starten.', 'Auf die Straße tippen: Mit jedem Tipp läuft das Huhn eine Spur weiter und der Faktor steigt.', 'Rechtzeitig auszahlen – ein Unfall kostet den Einsatz. Das Huhn ist danach nur kurz benommen.'],
    example: 'Stufe Leicht, 5 Spuren geschafft, Auszahlen bei ×1,64 → 100 werden zu 164.',
  },
  plinko: {
    goal: 'Die Kugel soll in ein Fach mit hohem Multiplikator fallen.',
    steps: ['Reihen (8, 12 oder 16) und Risiko wählen – hohes Risiko hat außen riesige, in der Mitte kleine Faktoren.', 'Kugel fallen lassen: An jedem Stift springt sie zufällig nach links oder rechts.', 'Das Fach unten bestimmt deinen Gewinn: Einsatz × Faktor.'],
    example: '16 Reihen, hohes Risiko: Die Kugel landet ganz außen im ×1000-Fach → aus 10 werden 10.000.',
  },
  horses: {
    goal: 'Auf das Pferd setzen, das das Rennen gewinnt.',
    steps: ['Ein Pferd wählen – Favoriten gewinnen oft und zahlen wenig, Außenseiter umgekehrt.', 'Rennen starten und mitfiebern.', 'Gewinnt dein Pferd, zahlt es seinen Faktor.'],
    example: '100 auf Lucky Lou (×12), er gewinnt → 1.200 Chips.',
  },
  pusher: {
    goal: 'Mit deiner Münze möglichst viele Münzen über die Kante schieben.',
    steps: ['Einsatz wählen und Münze einwerfen.', 'Der Schieber drückt den Stapel nach vorne.', 'Was über die Kante fällt, gehört dir – Goldmünzen zahlen bis ×20.'],
    example: 'Einwurf 50, drei Münzen und eine Goldmünze ×5 fallen → Gewinn laut Anzeige.',
  },
  keno: {
    goal: 'Möglichst viele der gezogenen Zahlen vorher tippen.',
    steps: ['1 bis 10 Zahlen von 1 bis 40 antippen.', 'Ziehen: 10 Zahlen werden ausgelost.', 'Die Gewinntabelle zeigt, was deine Anzahl Treffer zahlt.'],
    example: '5 Zahlen getippt, 4 davon werden gezogen → laut Tabelle ein schöner Gewinn.',
  },
  lotto: {
    goal: '6 Zahlen tippen und möglichst viele Richtige haben.',
    steps: ['6 Zahlen von 1 bis 49 wählen (oder Quicktipp).', 'Sofort ziehen – 6 Kugeln fallen.', 'Ab 2 Richtigen gibt es Chips, 6 Richtige zahlen 1.000.000×.'],
    example: '3 Richtige zahlen laut Tabelle ein Mehrfaches deines Einsatzes.',
  },
  bingo: {
    goal: 'Volle Reihen, Spalten oder Diagonalen auf deinen Karten vervollständigen.',
    steps: ['1 bis 4 Karten kaufen.', 'Ziehung starten: 35 von 75 Kugeln werden gezogen und automatisch markiert.', 'Jede volle Linie zählt – je mehr Linien pro Karte, desto mehr.'],
    example: 'Eine Karte schafft zwei Linien → laut Tabelle ein Vielfaches des Karten-Einsatzes.',
  },
};

/** Spielschlüssel zu einem Pfad (#/slots/neon → slots). */
export function gameForPath(path) {
  if (path === 'pokertisch') return 'poker';
  const hit = Object.entries(GAMES).find(([, g]) => g.path === path);
  return hit ? hit[0] : null;
}
