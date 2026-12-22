// Neuigkeiten für „Entdecken“: das neueste Update steht oben.
// Neues Update: Eintrag vorn einfügen. Der Punkt am Menü erscheint dann von allein, bis jemand hineingeschaut hat.
// Jeder Punkt braucht ein Ziel (to = Adresse hinter „#/“) und eine kurze Knopf-Beschriftung (cta).

export const NEWS = [
  {
    v: '2.0', date: '2026-12-22', title: 'Bau dein eigenes Casino!',
    text: 'Das bisher größte Update: Deine Chips werden zu einem Haus voller Automaten, Tische und Gäste. Dazu kommen sechs neue Minigames.',
    items: [
      { icon: '🏗️', title: 'Mein Casino', text: 'Vom Hinterhof bis zum Penthouse baust du Stück für Stück aus. Deine Gäste füllen die Kasse, auch wenn du weg bist.', to: 'meincasino', cta: 'Jetzt bauen' },
      { icon: '👋', title: 'Besuche und Casino-Wert', text: 'Schau dir an, was die anderen gebaut haben. Die Rangliste zeigt jetzt auch, wie viel in jedem Casino steckt.', to: 'rangliste/casino', cta: 'Andere besuchen' },
      { icon: '🕹️', title: 'Sechs neue Minigames', text: 'Elfmeter, Tresorknacker, Ballon, Schatztaucher, Drähte und Angeln. Alles zum Antippen.', to: 'lobby/mini', cta: 'Minigames ansehen' },
      { icon: '🐔', title: 'Hühnerstraße in Schön', text: 'Das Huhn läuft beim Antippen los, und auf der Straße ist mehr Betrieb. Die Gewinnchancen sind dieselben.', to: 'huehnerstrasse', cta: 'Über die Straße' },
      { icon: '🧭', title: 'Entdecken', text: 'Hier stehen ab jetzt alle Neuigkeiten und ein Überblick über die ganze App.', to: 'entdecken/alles', cta: 'Zum Überblick' },
    ],
  },
  {
    v: '1.8', date: '2026-12-22', title: 'Serien und Casino-Tour',
    items: [
      { icon: '🔥', title: 'Serien', text: 'Sechs Spiele zählen mit, wie oft du hintereinander richtig liegst. Ab fünf gibt es Rahmen, Titel und Münz-Designs.', to: 'coinflip', cta: 'Serie starten' },
      { icon: '🎁', title: 'Casino-Tour', text: 'Fünf Spiele, fünf kleine Aufgaben und am Ende eine Schatzkiste.', to: 'lobby/tour', cta: 'Zur Tour' },
    ],
  },
  {
    v: '1.7', date: '2026-12-22', title: 'Slots neu abgestimmt',
    items: [
      { icon: '🎰', title: 'Seltener heißt mehr Gewinn', text: 'Bei allen sieben Automaten zahlen seltene Symbole jetzt immer mehr als häufige.', to: 'slots', cta: 'Zu den Automaten' },
    ],
  },
  {
    v: '1.6', date: '2026-12-22', title: 'Börse und mehr Hilfe',
    items: [
      { icon: '📈', title: 'Börse', text: 'Steigt oder fällt der Kurs? Fünf ausgedachte Aktien mit Live-Chart.', to: 'boerse', cta: 'Zur Börse' },
      { icon: '🛟', title: 'Mehr Rettungs-Chips', text: 'Wer unter 100 Chips fällt, bekommt alle 30 Minuten 5.000 neue.', to: 'lobby', cta: 'Zur Lobby' },
    ],
  },
  {
    v: '1.5', date: '2026-12-21', title: 'Eigene Welten, eigenes Profil',
    items: [
      { icon: '🏴‍☠️', title: 'Automaten mit eigener Welt', text: 'Jeder Automat hat seine eigene Kulisse und Melodie, dazu ein Glücksmuster in den Freispielen.', to: 'slots', cta: 'Automaten ansehen' },
      { icon: '👤', title: 'Dein Profil', text: 'Bild, Rahmen, Status und Lieblingsabzeichen. So sehen dich die anderen.', to: 'profil', cta: 'Profil gestalten' },
      { icon: '📲', title: 'Auf anderen Geräten weiterspielen', text: 'Nimm deinen Spielstand per QR-Code oder Link mit.', to: 'profil/geraet', cta: 'Gerät wechseln' },
      { icon: '❓', title: '„So geht’s“ in jedem Spiel', text: 'Ziel, Ablauf und ein Beispiel, kurz erklärt.', to: 'regeln', cta: 'Alle Erklärungen' },
    ],
  },
  {
    v: '1.4', date: '2026-12-21', title: 'Viele neue Spiele',
    items: [
      { icon: '🎮', title: '27 Spiele auf einen Schlag', text: 'Von Baccarat bis Bingo, sortiert nach Kategorien und mit Suche.', to: 'lobby/all', cta: 'Alle Spiele' },
      { icon: '🃏', title: 'Poker mit Freunden', text: 'Eröffne einen Tisch und spiel live mit bis zu fünf Freunden.', to: 'poker', cta: 'Zum Poker' },
      { icon: '🤝', title: 'Freundschaftsanfragen', text: 'Freunde finden, annehmen und vergleichen.', to: 'freunde', cta: 'Zu den Freunden' },
    ],
  },
];

export const LATEST = NEWS[0].v;

/** Welche Updates sind neu, wenn zuletzt „seen“ angeschaut wurde? Ohne Angabe nur das neueste. */
export function newSince(seen) {
  const at = NEWS.findIndex((n) => n.v === seen);
  return NEWS.slice(0, at < 0 ? 1 : at).map((n) => n.v);
}

const KEY = 'friendsCasino.newsSeen';
export const seenNews = () => { try { return localStorage.getItem(KEY); } catch { return LATEST; } };
export const hasNews = () => seenNews() !== LATEST;
export function markNewsSeen() { try { localStorage.setItem(KEY, LATEST); } catch { /* privater Modus: Punkt bleibt */ } }
