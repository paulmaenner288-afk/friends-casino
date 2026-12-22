// Spielstand auf ein anderes Gerät bringen: QR-Code, Teilen (AirDrop), Link kopieren –
// und auf dem neuen Gerät: Link öffnen oder einfügen (wichtig für die App auf dem Home-Bildschirm,
// die einen eigenen Speicher hat und Links sonst in Safari öffnet).

import { el, fmt } from './util.js';
import * as st from './state.js';
import { toast } from './fx.js';
import { modal, confirmDialog } from './ui.js';
import { fetchSave, transferLink, push } from './sync.js';
import { qrSvg, parseCode } from './qr.js';

export { parseCode };

const FLAG = 'friendsCasino.notice';


/** Hinweis nach dem Neuladen zeigen (z. B. „Willkommen zurück“). */
export function noteAfterReload(text) {
  try { sessionStorage.setItem(FLAG, text); } catch { /* privat */ }
}
export function takeNotice() {
  try {
    const t = sessionStorage.getItem(FLAG);
    sessionStorage.removeItem(FLAG);
    return t;
  } catch { return null; }
}

/** Spielstand mit dem Code auf dieses Gerät holen (fragt vorher). */
export async function receive(code) {
  const [id, token] = (parseCode(code) || '').split('.');
  if (!id || !token) { toast('Das ist kein gültiger Übertragungs-Link.', 'warn'); return false; }
  let data;
  try {
    data = await fetchSave(id, token);
  } catch (e) {
    toast(e.message === 'code' ? 'Dieser Link ist ungültig.' : 'Server nicht erreichbar – versuch es gleich noch mal.', 'warn', 4000);
    return false;
  }
  const save = data.save || {};
  const me = st.player();
  if (me && me.id === id) { toast('Das ist schon dein Spielstand auf diesem Gerät.', 'info'); return false; }
  const name = save.name || data.name;
  const ok = await confirmDialog(
    `Spielstand von „${name}“ mit ${fmt((save.chips || 0) + (save.table || 0))} Chips auf dieses Gerät holen?${me ? ` Der Stand von „${me.name}“ auf diesem Gerät wird dabei ersetzt.` : ''}`,
    { ok: 'Übernehmen', title: 'Spielstand übernehmen' },
  );
  if (!ok) return false;
  st.adopt({ ...save, name }, id, token);
  noteAfterReload(`Willkommen zurück, ${name}! Dein Spielstand ist jetzt auch auf diesem Gerät.`);
  location.replace('#/');
  location.reload();
  return true;
}

/** Eingabefeld: Link vom anderen Gerät einfügen. */
export function receiveBox({ compact = false } = {}) {
  const input = el('input.input.xfer__input', {
    type: 'text', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
    placeholder: 'Link vom anderen Gerät hier einfügen', 'aria-label': 'Übertragungs-Link',
  });
  const go = el('button.btn.btn--pink', { type: 'button', onclick: () => receive(input.value) }, 'Übernehmen');
  const paste = navigator.clipboard && navigator.clipboard.readText
    ? el('button.btn.btn--ghost', {
      type: 'button',
      onclick: async () => {
        try {
          const t = await navigator.clipboard.readText();
          input.value = t;
          if (parseCode(t)) receive(t);
          else toast('In der Zwischenablage ist kein Casino-Link.', 'warn');
        } catch { input.focus(); toast('Tippe ins Feld und wähle „Einfügen“.', 'info'); }
      },
    }, '📋 Einfügen')
    : null;
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); receive(input.value); } });
  return el(`div.xfer__receive${compact ? '.is-compact' : ''}`, input, el('div.row', paste, go));
}

function showQr(link) {
  const box = el('div.xfer__qr');
  box.innerHTML = qrSvg(link);
  modal({
    title: 'QR-Code scannen',
    cls: 'modal--qr',
    body: el('div',
      box,
      el('ol.xfer__steps',
        el('li', 'Auf dem iPad oder Handy die ', el('b', 'Kamera'), ' öffnen.'),
        el('li', 'Auf den Code richten und den gelben Link antippen.'),
        el('li', el('b', '„Übernehmen“'), ' tippen – fertig.')),
      el('p.xfer__hint', 'Spielst du dort über das Casino-Symbol auf dem Home-Bildschirm? Dann öffnet sich der Link in Safari. In dem Fall den Link lieber kopieren und in der App unter Profil → „Hier übernehmen“ einfügen.')),
  });
}

/** Profil-Bereich: senden und empfangen. */
export function transferPanel() {
  const canShare = typeof navigator.share === 'function';
  const getLink = async () => { await push(); return transferLink(); };
  const copy = async () => {
    const link = await getLink();
    try {
      await navigator.clipboard.writeText(link);
      toast('Link kopiert! Auf dem iPad unter Profil → „Hier übernehmen“ einfügen.', 'win', 4500);
    } catch {
      modal({ title: 'Dein Link', body: el('input.input', { value: link, readonly: true, onfocus: (e) => e.target.select() }) });
    }
  };
  const share = async () => {
    const link = await getLink();
    try {
      await navigator.share({ title: 'Mein Friends-Casino-Spielstand', url: link });
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      copy();
    }
  };
  return el('section.panel.xfer', { dataset: { part: 'geraet' } },
    el('div.panel__head', el('h2', '📱 Auf anderem Gerät spielen')),
    el('p', 'Nimm deinen Spielstand mit aufs iPad, Handy oder einen anderen Computer. Danach spielen beide Geräte mit demselben Stand – das zuletzt benutzte Gerät gilt.'),
    el('div.xfer__grid',
      el('div.xfer__card',
        el('h3', '📤 Von hier senden'),
        el('div.xfer__btns',
          el('button.btn.btn--gold', { type: 'button', onclick: async () => showQr(await getLink()) }, '▦ QR-Code zeigen'),
          canShare ? el('button.btn.btn--cyan', { type: 'button', onclick: share }, '📤 Teilen / AirDrop') : null,
          el('button.btn.btn--ghost', { type: 'button', onclick: copy }, '🔗 Link kopieren')),
        el('p.xfer__hint', '🔒 Gib den Link nicht weiter – wer ihn hat, spielt mit deinen Chips.')),
      el('div.xfer__card',
        el('h3', '📥 Hier übernehmen'),
        el('p.xfer__hint', 'Link vom anderen Gerät einfügen (z. B. über die gemeinsame Zwischenablage von Apple):'),
        receiveBox())));
}
