// Poker für Einsteiger: Rollen am Tisch und kurze Erklärungen zu jeder Aktion.
// Gemeinsam für den Computer-Tisch (poker.js) und den Freundes-Tisch (mp-poker.js).

import { el, fmt } from '../util.js';

/** Rollen eines Platzes in der laufenden Hand: Dealer, Small Blind, Big Blind (Heads-up: Dealer = Small Blind). */
export function rolesOf(i, dealer, sbIdx, bbIdx) {
  const r = [];
  if (i === dealer) r.push('dealer');
  if (i === sbIdx) r.push('sb');
  if (i === bbIdx) r.push('bb');
  return r;
}

export const ROLE_LABEL = { dealer: 'Dealer', sb: 'Small Blind', bb: 'Big Blind' };
export const ROLE_SHORT = { dealer: 'D', sb: 'SB', bb: 'BB' };

/** Kurze Erklärung einer Rolle. */
export function roleHint(role, sb, bb) {
  if (role === 'dealer') return 'Dealer = gibt die Karten, handelt nach dem Flop als Letzter';
  if (role === 'sb') return `Small Blind = halber Pflichteinsatz, ${fmt(sb)} Chips`;
  return `Big Blind = Pflichteinsatz, ${fmt(bb)} Chips`;
}

/** Rollen-Schilder für einen Platz (leer, wenn keine Hand läuft). */
export function paintRoles(box, roles) {
  box.replaceChildren(...roles.map((r) => el(`span.prole.prole--${r}`, { title: ROLE_LABEL[r] }, ROLE_LABEL[r])));
  box.classList.toggle('is-on', roles.length > 0);
}

/** Deutsche Kurzform für das Aktions-Schild am Platz, z. B. „Raise 40“. */
export function actionBadge(label, bet) {
  if (!label) return '';
  if (label === 'Fold' || label === 'Check') return label;
  if (label === 'Small Blind') return `SB ${fmt(bet)}`;
  if (label === 'Big Blind') return `BB ${fmt(bet)}`;
  return bet > 0 ? `${label} ${fmt(bet)}` : label;
}

/** Erklärung einer Aktion für die Ansage in der Tischmitte. */
export function actionHint(label, { bet = 0, sb = 0, bb = 0, toCall = 0 } = {}) {
  switch (label) {
    case 'Small Blind': return `Small Blind = halber Pflichteinsatz, ${fmt(sb)} Chips`;
    case 'Big Blind': return `Big Blind = Pflichteinsatz, ${fmt(bb)} Chips`;
    case 'Fold': return 'Fold = steigt aus, die Karten sind weg';
    case 'Check': return 'Check = schiebt weiter, ohne etwas zu setzen';
    case 'Call': return `Call = geht mit, jetzt ${fmt(bet)} Chips in dieser Runde`;
    case 'Bet': return `Bet = setzt als Erster ${fmt(bet)} Chips`;
    case 'Raise': return `Raise = erhöht auf ${fmt(bet)} Chips${toCall ? ` – die anderen müssen nachziehen` : ''}`;
    case 'All-in': return `All-in = setzt alle Chips (${fmt(bet)})`;
    default: return '';
  }
}

/**
 * Ansage: wer was gemacht hat, mit kurzer Erklärung. node sitzt in der Tischmitte (großer Bildschirm),
 * barNode über den Knöpfen (Handy, dort ist die Tischmitte zu eng).
 */
export function callout() {
  const make = (place) => {
    const who = el('b.pcall__who');
    const what = el('span.pcall__what');
    const hint = el('small.pcall__hint');
    const node = el(`div.pcall.pcall--${place}`, el('div.pcall__line', who, what), hint);
    return { node, who, what, hint, place };
  };
  const parts = [make('table'), make('bar')];
  parts[0].node.setAttribute('aria-live', 'polite');
  return {
    node: parts[0].node,
    barNode: parts[1].node,
    /** say('Bot Max', 'Raise 40', 'Raise = erhöht …', 'raise') */
    say(name, text, explain = '', kind = '') {
      for (const p of parts) {
        p.who.textContent = name ? `${name}: ` : '';
        p.what.textContent = text;
        p.hint.textContent = explain;
        p.node.className = `pcall pcall--${p.place} is-on${kind ? ` pcall--${kind}` : ''}`;
        void p.node.offsetWidth;
        p.node.classList.add('is-pop');
      }
    },
    clear() { for (const p of parts) p.node.className = `pcall pcall--${p.place}`; },
  };
}

/** Kind-Kürzel für die Farbe der Ansage. */
export const actKind = (label) => (label || '').toLowerCase().replace(/[^a-z]/g, '');

/** Kleine Legende der Rollen (unter dem Tisch). */
export function roleLegend(sb, bb) {
  return el('div.prole-legend',
    el('span', el('span.prole.prole--dealer', 'Dealer'), ' gibt die Karten'),
    el('span', el('span.prole.prole--sb', 'Small Blind'), ` zahlt ${fmt(sb)} Pflicht`),
    el('span', el('span.prole.prole--bb', 'Big Blind'), ` zahlt ${fmt(bb)} Pflicht`));
}
