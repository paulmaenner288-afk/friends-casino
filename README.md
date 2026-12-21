# Friends Casino 🎰

Ein knallbuntes Casino für dich und deine Freunde – **nur zum Spaß, kein echtes Geld.**
Chips sind eine virtuelle Spielwährung ohne Wert: keine Einzahlungen, keine Käufe, keine Auszahlungen.

## Was drin ist

| Spiel | Regeln | Auszahlungsquote |
|---|---|---|
| **Slots** (7 Automaten) | Friends Fortune (Klassik, Multiplikator-Freispiele), Piratenschatz (Spezialsymbol breitet sich aus), Juwelen-Wege (243 Wege, Kronen-Wilds ×2/×3), Neon 777 (Retro, Münzen), Sternenstaub (Gewinne überall, Multiplikator-Sterne), Sheriff-Stern (Linien in beide Richtungen, wachsende Wilds), Perlen der Tiefsee (Mystery-Muscheln). 3 goldene Tokens = 10 Freispiele, Upgrade-Rad auf 20 | 95,9–96,7 % (exakt berechnet, inkl. Freispiele) |
| **Blackjack** | 6 Decks, Dealer zieht bis 16 / steht ab 17, Blackjack 3:2, Double, Split bis 4 Hände | ≈ 99,5 % mit guter Strategie |
| **Poker** | Texas Hold’em No-Limit gegen bis zu 5 Computer-Gegner, Side-Pots, Split-Pots | 100 % (keine Gebühr) |
| **Roulette** | Europäisch (0–36), Zahlen, Rot/Schwarz, Gerade/Ungerade, Dutzende, Kolonnen, Hälften | 97,3 % |
| **Rubbellos** | 3 gleiche Symbole gewinnen, bis 100× | 90 % |
| **Coin Flip** | Kopf oder Zahl, Gewinn verdoppelt | 100 % |

Dazu: 10.000 Start-Chips, tägliches Glücksrad (500–5.000), Rettungs-Chips (1.000 pro Stunde, wenn du pleite bist),
gemeinsame Rangliste, Freundesliste mit Tagesvergleich, Highlights und Slot-Duellen (10 Spins, keine Chip-Übertragung),
Risiko nach jedem Gewinn (Rot/Schwarz ×2, Farbe ×4, Risikoleiter bis 64× – faire 100 %), Profil mit Statistik, 28 Abzeichen, Soundeffekte (stummschaltbar) und ein Link,
mit dem du deinen Stand auf ein anderes Gerät mitnimmst.

Alle Zufallsergebnisse kommen aus `crypto.getRandomValues` (ohne Verzerrung), Karten werden per Fisher-Yates gemischt.
Die Animationen zeigen nur das schon feststehende Ergebnis.

## Aufbau

```
index.html            Einstieg (alles in einer App, Hash-Routing: #/slots, #/poker …)
css/casino.css        Design
js/                   App, Zustand, Sound, Effekte, Bonus, Rangliste
js/games/*-logic.js   Spielregeln ohne Oberfläche (getestet)
js/games/*.js         Spiel-Oberflächen
server/worker.js      Ranglisten-Server (Cloudflare Worker + D1)
server/dev-server.rb  Lokaler Test-Server mit derselben API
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
- Poker spielst du gegen Computer-Gegner, nicht live gegen deine Freunde. Die Rangliste zeigt, wer insgesamt vorne liegt.
