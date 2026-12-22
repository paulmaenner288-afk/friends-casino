# Friends Casino 🎰

Ein knallbuntes Casino für dich und deine Freunde – **nur zum Spaß, kein echtes Geld.**
Chips sind eine virtuelle Spielwährung ohne Wert: keine Einzahlungen, keine Käufe, keine Auszahlungen.

## Was drin ist

| Spiel | Regeln | Auszahlungsquote |
|---|---|---|
| **Slots** (7 Automaten) | Friends Fortune (Klassik, Multiplikator-Freispiele), Piratenschatz (Spezialsymbol breitet sich aus), Juwelen-Wege (243 Wege, Kronen-Wilds ×2/×3), Neon 777 (Retro, Münzen), Sternenstaub (Gewinne überall, Multiplikator-Sterne), Sheriff-Stern (Linien in beide Richtungen, wachsende Wilds), Perlen der Tiefsee (Mystery-Muscheln) – jeder Automat mit eigener Kulisse, eigenem Gehäuse und eigener Walzen-Melodie, Freispiele mit goldenem Freispiel-Modus. 3 goldene Tokens = 10 Freispiele, Upgrade-Rad auf 20, dazu ein ausgelostes Glücksmuster (jeder Treffer multipliziert den ganzen Dreh: ×2, ×3, ×4 …) | 96,4–96,6 % (exakt berechnet, inkl. Freispiele und Glücksmuster; je seltener ein Symbol, desto höher sein Gewinn) |
| **Blackjack** | 6 Decks, Dealer zieht bis 16 / steht ab 17, Blackjack 3:2, Double, Split bis 4 Hände | ≈ 99,5 % mit guter Strategie |
| **Poker** | Texas Hold’em No-Limit gegen bis zu 5 Computer-Gegner – oder live mit 2–6 Freunden (Server mischt und wertet aus), Side-Pots, Split-Pots. Für Einsteiger: Schilder für Dealer/Small Blind/Big Blind und eine Ansage, die jeden Zug erklärt | 100 % (keine Gebühr) |
| **Roulette** | Europäisch (0–36), Zahlen, Rot/Schwarz, Gerade/Ungerade, Dutzende, Kolonnen, Hälften | 97,3 % |
| **Rubbellos** | 3 gleiche Symbole gewinnen, bis 100× | 90 % |
| **Coin Flip** | Kopf oder Zahl, Gewinn verdoppelt | 100 % |
| **Börse** | Live-Chart (Kerzen oder Linie) mit fünf ausgedachten Aktien, Trends und Eilmeldungen. Tipp „steigt“ oder „fällt“, Laufzeit 10, 30 oder 60 s – richtig zahlt 1,94×. Die Richtung wird vorher 50 : 50 ausgelost, der Kursverlauf zeigt sie nur | 97 % |
| **27 weitere Spiele** | Karten (Baccarat, Video-Poker, Three Card, Caribbean Stud, Let It Ride, Pai Gow, Hi-Lo, Casino War, Dragon Tiger, Red Dog, Andar Bahar), Tisch (Craps, Sic Bo, Chuck-a-Luck, Glücksrad), Schnelle Spiele (Dice, Limbo, Crash, Mines, Tower, Hühnerstraße, Plinko, Pferderennen, Münzschieber), Lotterie (Keno, Lotto, Bingo) | jeweils auf der Regeln-Seite |

Dazu: 10.000 Start-Chips, tägliches Glücksrad (500–5.000), Rettungs-Chips (5.000 alle 30 Minuten, wenn du pleite bist),
gemeinsame Rangliste, Freundschaftsanfragen (oder sofort per Freundes-Link), Tagesvergleich, Highlights und Slot-Duelle (10 Spins, keine Chip-Übertragung),
Poker-Tische mit Freunden (Einladung mit Buy-in, 30 s Zug-Timer), freie Einsätze, Auto-Spin (10–100 oder bis Stopp),
Risiko nach jedem Gewinn (Rot/Schwarz ×2, Farbe ×4, Risikoleiter bis 64× – faire 100 %), „So geht’s“-Erklärung für jedes Spiel,
Profil mit Statistik, eigenem Profilbild, Rahmen, Status und Lieblingsabzeichen (für alle sichtbar, mit eigener Profilseite #/spieler/…), 67 Abzeichen, Soundeffekte (stummschaltbar),
Geräte-Übertragung (QR-Code, Teilen/AirDrop oder Link einfügen – auch in der App auf dem Home-Bildschirm) und
Geschenke vom Casino (Chips mit persönlicher Nachricht, poppen beim nächsten Öffnen der App auf).

**Serien**: Coin Flip, Hi-Lo, Roulette (einfache Chancen), Blackjack, Börse und Dice zählen, wie oft man in Folge richtig liegt –
mit wachsender Flamme (ab 3, 5 und 10), eigenem Rekord je Spiel und dem nächsten Rekord aus der Freundesliste.
Bei 5, 8 und 12 in Folge gibt es Flammen-Rahmen, Titel und Münz-Designs (nur Optik, keine Chips). Serien laufen nie ab.

**Casino-Tour**: 5 zufällige Spiele mit je einer kleinen Aufgabe (39 zur Auswahl, alle mit kleinstem Einsatz machbar), danach eine
Schatzkiste mit 1.000–3.000 Chips und manchmal einem von 12 Sammelstücken. Chips höchstens dreimal am Tag, Pause jederzeit möglich.

Alle Zufallsergebnisse kommen aus `crypto.getRandomValues` (ohne Verzerrung), Karten werden per Fisher-Yates gemischt.
Die Animationen zeigen nur das schon feststehende Ergebnis.

## Aufbau

```
index.html            Einstieg (alles in einer App, Hash-Routing: #/slots, #/poker …)
css/casino.css        Design
css/themes.css        Eigene Welt je Automat (Kulisse, Gehäuse, Freispiel-Modus)
css/play.css          Serien und Casino-Tour
js/                   App, Zustand, Sound, Effekte, Bonus, Rangliste
js/streaks-logic.js   Serien: Regeln, Flammen-Stufen, Belohnungen (Anzeige: js/streaks.js, js/flame.js)
js/tour-logic.js      Casino-Tour: Aufgaben, Sammelstücke, Schatzkiste (Spielstand: js/tour-state.js, Anzeige: js/tour.js)
js/games/*-logic.js   Spielregeln ohne Oberfläche (getestet)
js/games/*.js         Spiel-Oberflächen
server/worker.js      Server (Cloudflare Worker + D1): Rangliste, Freunde, Duelle, Poker-Tische, Geschenke
js/games/mp-engine.js Poker-Engine für Freundes-Tische – steht als Kopie auch in server/worker.js
server/sync-engine.py überträgt die Engine in den Worker (nach jeder Änderung an mp-engine.js ausführen)
server/dev-server.rb  Lokaler Test-Server mit derselben API (führt die Poker-Engine über jsc aus)
tests/                Logik-Tests (Browser: tests/index.html)
```

Kein Build-Schritt, keine Abhängigkeiten.

## Lokal ausprobieren

```bash
/usr/bin/ruby server/dev-server.rb . 8770
```

Dann <http://localhost:8770> öffnen. Lokal spricht die App automatisch mit dem Test-Server
(Daten in `../casino-dev-db.json`). Tests: <http://localhost:8770/tests/index.html>.

## Veröffentlichen

1. **Seite**: Den Ordner als GitHub-Repository hochladen und unter *Settings → Pages* „Deploy from branch“ (main, `/`) wählen.
2. **Rangliste** (Cloudflare, kostenlos):
   - *Workers & Pages → D1* → Datenbank `friends-casino` anlegen.
   - *Workers & Pages → Create → Worker* `friends-casino` anlegen, Inhalt von `server/worker.js` einfügen, *Deploy*.
   - Im Worker unter *Settings → Bindings* die D1-Datenbank mit dem Variablennamen **`DB`** verbinden.
   - Die Tabelle legt der Worker beim ersten Aufruf selbst an.
3. Steht der Worker unter einer anderen Adresse, diese in `js/config.js` (`SERVER`) und in der
   Content-Security-Policy in `index.html` (`connect-src`) eintragen.

Den Link zur GitHub-Pages-Seite an Freunde schicken – fertig.

## Gut zu wissen

- Der Spielstand liegt im Browser (localStorage) und wird zur Rangliste hochgeladen. Wer sich mit Entwickler-Werkzeugen
  auskennt, könnte seinen Kontostand fälschen – für eine Runde unter Freunden ist das bewusst so einfach gehalten.
- Jeder Spieler hat eine zufällige ID und ein geheimes Token. Nur wer das Token kennt, kann den eigenen Eintrag ändern;
  der Server speichert davon nur einen SHA-256-Hash.
- Namen sind eindeutig (Groß-/Kleinschreibung egal).
- Spielst du auf mehreren Geräten, gewinnt der neueste Stand: Jeder Speicherstand hat eine laufende Nummer (`rev`),
  der Server lehnt ältere ab (412), und beim Öffnen holt sich die App einen neueren Stand vom anderen Gerät.
  Ein gelöschtes Konto kommt nicht durch ein altes Gerät zurück (410).
- Poker gibt es gegen Computer-Gegner oder live mit Freunden. Am Freundes-Tisch liegen die Stacks auf dem Server;
  die App fragt den Tisch etwa jede Sekunde ab. Zug-Timer und nächste Hand werden bei jeder Abfrage nachgeholt.
- Geschenke vom Casino trägt man in der D1-Konsole ein (die Chips kommen vom Casino, nicht von einem Spielerkonto):
  `INSERT INTO gifts (id, pid, amount, message, sender, created) VALUES ('g-…', '<Spieler-ID>', 50000, 'Nachricht', 'Paul', <Zeit in ms>);`
  Beim nächsten Öffnen holt die App offene Geschenke ab. Der Server löst jedes Geschenk genau einmal ein
  (`redeemed` wird nur gesetzt, wenn es noch leer ist), erst danach gibt es die Chips und den Dialog mit der Nachricht.
  Geschenke mit einer ID „p-…“ hat ein Spieler von seinem Guthaben geschickt; der Dialog zeigt dann „Von <Name>“.
- Serien-Rekorde, Titel, Tour-Anzahl und Sammelstücke stehen als Zähler im öffentlichen Profil (`info.c`). Der Server übernimmt
  dort bis zu 24 Zähler mit beliebigen Namen aus Buchstaben, neue Werte brauchen also keine Änderung am Worker.
- Freundschaften liegen auf dem Server. Eine Anfrage muss angenommen werden; der eigene Freundes-Link enthält einen
  Code, mit dem man sofort befreundet ist. Entfernen gilt für beide Seiten.
