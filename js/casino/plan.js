// Mein Casino – der Bauplan. ALLE Preise und Einnahmen stehen nur in dieser Datei.
//
// Teil 1 kostet zusammen genau TOTAL Chips (tests/v200.js rechnet nach). Wer Preise ändert, passt also
// entweder andere Preise oder TOTAL an und lässt danach die Simulation laufen: tests/casino-sim.js.
//
//   cost   Preise für Stufe 1, 2 und 3 (bei Deko und Personal: ein einziger Preis)
//   hour   Chips pro Stunde, die die Attraktion auf Stufe 1, 2 und 3 INSGESAMT bringt
//
// Reihenfolge und IDs nie ändern, nur hinten ergänzen: Das Casino wird für Besuche in dieser
// Reihenfolge verschlüsselt (siehe logic.js). Teil 2 kommt einfach als weitere Abschnitte dazu (part: 2).

/** Gesamtpreis von Teil 1. */
export const TOTAL = 10000000;

/** So viele Stunden sammeln sich Einnahmen, bis die Kasse voll ist (ohne Personal). */
export const BASE_HOURS = 8;
/** Jede eingestellte Person passt auf die Kasse auf: so viele Stunden mehr. */
export const STAFF_HOURS = 2;

/** Eigenes Spielen lockt Gäste an: jede Runde bringt so viele Minuten Einnahmen extra … */
export const PLAY_MINUTES = 6;
/** … mindestens aber so viele Chips … */
export const PLAY_MIN = 5;
/** … für höchstens so viele Runden am Tag. */
export const PLAY_ROUNDS = 100;

const a = (id, name, text, cost, hour) => ({ kind: 'item', id, name, text, cost, hour });
const d = (id, name, text, cost, hour) => ({ kind: 'deko', id, name, text, cost: [cost], hour: [hour] });
const p = (id, name, text, cost) => ({ kind: 'staff', id, name, text, cost: [cost], hour: [0] });

export const SECTIONS = [
  {
    id: 'hof', part: 1, name: 'Hinterhof-Spielhalle', short: 'Hinterhof', icon: '🧱', price: 0,
    text: 'Backstein, ein Rolltor und viel Platz für Träume.',
    things: [
      a('bandit', 'Einarmiger Bandit', 'Der Klassiker – am Hebel ziehen und hoffen.', [500, 2000, 7500], [60, 170, 340]),
      a('flipper', 'Flipper', 'Klackert, blinkt und will nie aufhören.', [1000, 3500, 10000], [90, 240, 480]),
      a('jukebox', 'Jukebox', 'Ein Chip, ein Lied. Die Gäste bleiben länger.', [1500, 5000, 12000], [130, 340, 600]),
      a('greifer', 'Greifautomat', 'Diesmal klappt es bestimmt mit dem Plüschhuhn.', [2500, 6500, 15000], [180, 420, 720]),
      a('kicker', 'Kickertisch', 'Wer zu null verliert, krabbelt unten durch.', [3500, 8500, 17000], [240, 500, 840]),
      a('billard', 'Billardtisch', 'Grüner Filz und leise Ansagen.', [4500, 10000, 21000], [300, 600, 960]),
      d('lichter', 'Lichterkette', 'Macht aus dem Hof eine Sommernacht.', 1500, 50),
      d('graffiti', 'Graffiti-Wand', 'Von einer Freundin des Hauses gesprüht.', 3500, 100),
      d('sofa', 'Palettensofa', 'Selbst gebaut und erstaunlich bequem.', 7500, 170),
      p('kalle', 'Hausmeister Kalle', 'Repariert alles mit Klebeband und passt auf die Kasse auf.', 6000),
    ],
  },
  {
    id: 'neon', part: 1, name: 'Neon-Saal', short: 'Neon-Saal', icon: '🌈', price: 50000,
    text: 'Reihe an Reihe blinkende Automaten.',
    things: [
      a('fortune', 'Friends Fortune', 'Kirschen, Glocken und die große Sieben.', [8000, 21000, 46000], [180, 480, 860]),
      a('piraten', 'Piratenschatz', 'Mit echtem Holzbein am Hebel.', [10000, 25000, 52000], [220, 520, 940]),
      a('juwelen', 'Juwelen-Wege', 'Funkelt bis auf die Straße.', [12000, 29000, 58000], [240, 580, 1000]),
      a('sterne', 'Sternenstaub', 'Ein Automat wie ein kleines Raumschiff.', [15000, 33000, 64000], [280, 640, 1100]),
      a('sheriff', 'Sheriff-Stern', 'Wer hier schummelt, wird verhaftet.', [18000, 37000, 70000], [320, 700, 1200]),
      a('rad', 'Riesen-Glücksrad', 'Rattert so laut, dass alle hinschauen.', [23000, 43000, 80000], [380, 800, 1300]),
      d('boden', 'Leuchtboden', 'Jeder Schritt lässt ein Feld aufleuchten.', 14000, 120),
      d('disco', 'Discokugel', 'Tausend kleine Lichtpunkte an der Wand.', 25000, 180),
      d('neonpalme', 'Neonpalmen', 'Urlaub, aber in Pink.', 36000, 240),
      p('toni', 'Technikerin Toni', 'Kein Automat bleibt länger als eine Minute stumm.', 31000),
    ],
  },
  {
    id: 'salon', part: 1, name: 'Kartensalon', short: 'Kartensalon', icon: '🎩', price: 150000,
    text: 'Samt, Messing und gedämpftes Licht.',
    things: [
      a('blackjack', 'Blackjack-Tisch', 'Einundzwanzig oder nichts.', [21000, 52000, 104000], [240, 620, 1100]),
      a('roulette', 'Roulette-Tisch', 'Das Herz eines jeden Casinos.', [25000, 60000, 116000], [280, 680, 1200]),
      a('poker', 'Poker-Tisch', 'Hier wird geblufft, was das Zeug hält.', [30000, 68000, 126000], [320, 740, 1300]),
      a('baccarat', 'Baccarat-Tisch', 'Sehr vornehm. Man flüstert.', [35000, 74000, 138000], [360, 800, 1400]),
      a('craps', 'Craps-Tisch', 'Hier wird gejubelt, bis die Wände wackeln.', [40000, 82000, 150000], [400, 860, 1500]),
      a('sicbo', 'Sic-Bo-Kuppel', 'Drei Würfel unter Glas.', [46000, 90000, 164000], [440, 940, 1600]),
      d('leuchter', 'Kronleuchter', 'Zweihundert Kristalle, alle einzeln geputzt.', 46000, 240),
      d('vorhang', 'Samtvorhänge', 'Schlucken jedes nervöse Hüsteln.', 68000, 320),
      d('galerie', 'Ahnengalerie', 'Lauter würdevolle Hühner in Goldrahmen.', 90000, 420),
      p('carlo', 'Croupier Carlo', 'Mischt schneller, als du gucken kannst.', 75000),
    ],
  },
  {
    id: 'show', part: 1, name: 'Showbühne mit Bar', short: 'Showbühne', icon: '🎤', price: 300000,
    text: 'Vorhang auf, Gläser hoch.',
    things: [
      a('bar', 'Cocktailbar', 'Alles alkoholfrei, alles mit Schirmchen.', [35000, 86000, 172000], [300, 800, 1450]),
      a('buehne', 'Große Bühne', 'Jeden Abend eine andere Show.', [42000, 98000, 190000], [360, 880, 1550]),
      a('fluegel', 'Konzertflügel', 'Spielt notfalls auch von allein.', [50000, 110000, 205000], [420, 960, 1650]),
      a('tanz', 'Tanzfläche', 'Hier tanzen sogar die Croupiers.', [56000, 120000, 225000], [460, 1050, 1800]),
      a('zauber', 'Zauberkiste', 'Rein geht einer, raus kommen Tauben.', [64000, 132000, 240000], [520, 1100, 1900]),
      a('loge', 'VIP-Loge', 'Beste Sicht und extra weiche Kissen.', [75000, 146000, 260000], [580, 1200, 2050]),
      d('scheinwerfer', 'Scheinwerfer', 'Damit auch jeder das Beste sieht.', 65000, 280),
      { ...d('glitzer', 'Glitzervorhang', 'Zwei Millionen Pailletten.', 95000, 380), col: 0 },
      d('konfetti', 'Konfettikanonen', 'Rums – und alles ist bunt.', 124000, 480),
      p('stella', 'Sängerin Stella', 'Ihr letzter Ton hängt noch lange in der Luft.', 110000),
    ],
  },
  {
    id: 'dach', part: 1, name: 'Penthouse mit Dachterrasse', short: 'Penthouse', icon: '🌃', price: 500000,
    text: 'Ganz oben. Unter dir die ganze Stadt.',
    things: [
      a('pool', 'Infinity-Pool', 'Schwimmen bis an den Rand der Nacht.', [50000, 122000, 245000], [360, 940, 1700]),
      a('highroller', 'Highroller-Tisch', 'Hier zählt nur, wer Nerven hat.', [58000, 136000, 265000], [420, 1050, 1850]),
      a('champagner', 'Brause-Turm', 'Dreihundert Gläser Himbeerbrause übereinander.', [66000, 150000, 285000], [480, 1150, 2000]),
      a('dj', 'DJ-Pult', 'Der Bass ist bis in den Hinterhof zu spüren.', [75000, 166000, 310000], [540, 1250, 2100]),
      a('heli', 'Hubschrauber', 'Für Gäste, die nicht gern Treppen steigen.', [85000, 182000, 330000], [600, 1350, 2250]),
      a('goldhuhn', 'Goldenes Huhn', 'Drei Meter hoch. Bringt angeblich Glück.', [97000, 198000, 360000], [680, 1450, 2450]),
      d('palmen', 'Dachpalmen', 'Mit dem Kran gebracht, eine nach der anderen.', 87000, 320),
      d('feuer', 'Feuerschalen', 'Knistern leise gegen den Nachtwind.', 122000, 440),
      d('teleskop', 'Sternwarte', 'Manche Gäste schauen hier stundenlang hoch.', 166000, 560),
      p('alfred', 'Concierge Alfred', 'Kennt jeden Gast beim Namen.', 145000),
    ],
  },
];

/** Farben für Attraktionen und Deko: Grundton (a), heller Ton (b), dunkler Ton (c). */
export const COLORS = [
  { id: 'pink', name: 'Pink', a: '#ff2bd6', b: '#ff9df0', c: '#8a0f78' },
  { id: 'rot', name: 'Rot', a: '#f0324f', b: '#ff9aa8', c: '#7d1024' },
  { id: 'orange', name: 'Orange', a: '#ff7a18', b: '#ffc08a', c: '#8f3c00' },
  { id: 'gold', name: 'Gold', a: '#f5b91f', b: '#ffe99a', c: '#8a5c00' },
  { id: 'gruen', name: 'Grün', a: '#1fbf67', b: '#97f5c0', c: '#0a5a30' },
  { id: 'cyan', name: 'Türkis', a: '#16bccb', b: '#a5f6fa', c: '#07606a' },
  { id: 'blau', name: 'Blau', a: '#3b6bff', b: '#a9c0ff', c: '#16308a' },
  { id: 'lila', name: 'Lila', a: '#9a4bff', b: '#d6b4ff', c: '#48158f' },
];

/** Lichtstimmung je Abschnitt (frei wählbar): Farbe der Neonröhren und der Wand. */
export const LIGHTS = [
  { id: 'pink', name: 'Pink', a: '#ff2bd6' },
  { id: 'cyan', name: 'Türkis', a: '#2de2e6' },
  { id: 'gold', name: 'Gold', a: '#ffd23f' },
  { id: 'lila', name: 'Lila', a: '#a566ff' },
  { id: 'gruen', name: 'Grün', a: '#39ff88' },
  { id: 'rot', name: 'Rot', a: '#ff3864' },
];
