// Spielerprofil: Statistiken, Abzeichen, Name/Farbe, Gerätewechsel.

import { el, fmt, cleanName } from '../util.js';
import * as st from '../state.js';
import { ACHIEVEMENTS } from '../achievements.js';
import { push, transferLink } from '../sync.js';
import { chipIcon, modal } from '../ui.js';
import { toast } from '../fx.js';
import { sfx, isMuted, setMuted } from '../audio.js';

export function mount(root) {
  const render = () => {
    const S = st.player();
    const s = S.stats;
    const fav = st.favoriteGame();
    const rounds = st.totalRounds();
    const big = s.biggest.amount ? `${fmt(s.biggest.amount)}${s.biggest.game ? ` (${st.GAMES[s.biggest.game].name})` : ''}` : '–';
    const maxRounds = Math.max(1, ...Object.values(s.rounds));
    const catRows = Object.entries(st.CATEGORIES).map(([ck, c]) => [c, Object.entries(st.GAMES).filter(([, g]) => g.cat === ck).reduce((t, [k]) => t + (s.rounds[k] || 0), 0)]);
    const maxCat = Math.max(1, ...catRows.map(([, n]) => n));
    const gameRows = Object.entries(st.GAMES).sort(([a], [b]) => (s.rounds[b] || 0) - (s.rounds[a] || 0));
    const played = gameRows.filter(([k]) => (s.rounds[k] || 0) > 0).length;
    const bar = (label, n, max) => el('div.bar',
      el('span.bar__label', label),
      el('span.bar__track', el('i', { style: { width: `${(n / max) * 100}%` } })),
      el('span.bar__value', fmt(n)));
    const since = new Date(S.created).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

    const card = (icon, label, value, cls = '') => el(`div.stat${cls ? '.' + cls : ''}`, el('span.stat__icon', icon), el('span.stat__label', label), el('b.stat__value', value));

    root.replaceChildren(
      el('section.profile-head',
        el('span.avatar.avatar--xl', { style: { '--c': S.color } }, S.name.slice(0, 1).toUpperCase()),
        el('div.profile-head__who',
          el('h1.page-title', S.name),
          el('p.muted', `Im Casino seit ${since}`),
          el('div.profile-head__actions',
            el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: editName }, '✏️ Name & Farbe'),
            el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => { setMuted(!isMuted()); sfx.click(); render(); } }, isMuted() ? '🔇 Ton aus' : '🔊 Ton an'))),
        el('div.profile-head__balance', el('small', 'Kontostand'), el('b', chipIcon(), fmt(st.total())))),

      el('section.stats-grid',
        card('🏆', 'Größter Gewinn', big, 'stat--gold'),
        card('❤️', 'Lieblingsspiel', fav ? `${st.GAMES[fav].icon} ${st.GAMES[fav].name}` : '–', 'stat--pink'),
        card('🎲', 'Gespielte Runden', fmt(rounds), 'stat--cyan'),
        card('📈', 'Höchststand', fmt(s.peak), 'stat--green'),
        card('🪙', 'Gesamteinsatz', fmt(s.wagered)),
        card('💸', 'Gesamt ausgezahlt', fmt(s.won)),
        card('🃏', 'Blackjacks', fmt(s.c.blackjacks)),
        card('🎰', 'Jackpots', fmt(s.c.jackpots))),

      el('section.panel',
        el('div.panel__head', el('h2', 'Runden pro Kategorie'), el('span.link', `${played} von ${Object.keys(st.GAMES).length} Spielen ausprobiert`)),
        el('div.bars', catRows.map(([c, n]) => bar(`${c.icon} ${c.name}`, n, maxCat))),
        el('details.profile-games',
          el('summary', 'Runden pro Spiel'),
          el('div.bars', gameRows.map(([k, g]) => bar(`${g.icon} ${g.name}`, s.rounds[k] || 0, maxRounds))))),

      el('section.panel',
        el('div.panel__head', el('h2', `🎖️ Abzeichen`), el('span.link', `${Object.keys(S.ach).length}/${ACHIEVEMENTS.length}`)),
        el('div.ach-grid', ACHIEVEMENTS.map((a) => {
          const on = !!S.ach[a.id];
          const pr = !on && a.progress ? a.progress(S) : null;
          return el(`div.ach${on ? '.is-on' : ''}`,
            el('span.ach__icon', on ? a.icon : '🔒'),
            el('b.ach__name', a.name),
            el('small.ach__desc', a.desc),
            on ? el('small.ach__date', new Date(S.ach[a.id]).toLocaleDateString('de-DE'))
              : pr ? el('div.progress.progress--sm', el('i', { style: { width: `${Math.min(100, (pr[0] / pr[1]) * 100)}%` } })) : null);
        }))),

      el('section.panel',
        el('div.panel__head', el('h2', '📱 Auf anderem Gerät spielen')),
        el('p', 'Mit diesem persönlichen Link spielst du mit deinem Stand auf Handy oder Laptop weiter. Gib ihn nicht weiter – wer ihn hat, spielt mit deinen Chips.'),
        el('div.row', el('button.btn.btn--cyan', { type: 'button', onclick: copyLink }, '🔗 Meinen Link kopieren'))),
      el('a.admin-link', { href: '#/admin' }, '🔒 Admin'),
    );
  };

  async function copyLink() {
    await push();
    const link = transferLink();
    try {
      await navigator.clipboard.writeText(link);
      toast('Link kopiert! Öffne ihn auf deinem anderen Gerät.', 'win');
    } catch {
      modal({ title: 'Dein Link', body: el('input.input', { value: link, readonly: true, onfocus: (e) => e.target.select() }) });
    }
  }

  function editName() {
    const S = st.player();
    let color = S.color;
    const input = el('input.input', { type: 'text', maxlength: 16, value: S.name, 'aria-label': 'Spielername' });
    const err = el('p.form-error', { role: 'alert' });
    const sw = el('div.swatches', st.COLORS.map((c) => el('button.swatch', {
      type: 'button', style: { '--c': c }, 'aria-pressed': String(c === color), 'aria-label': `Farbe ${c}`,
      onclick: (e) => { color = c; sw.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); },
    })));
    modal({
      title: 'Name & Farbe',
      body: el('div.form', el('label.field', el('span', 'Spielername'), input), el('div.field', el('span', 'Farbe'), sw), err),
      actions: [
        { label: 'Abbrechen' },
        {
          label: 'Speichern', cls: 'btn--gold', keep: true,
          onClick: async (close) => {
            const name = cleanName(input.value);
            if (name.length < 2) { err.textContent = 'Bitte mindestens 2 Zeichen.'; return; }
            const old = S.name;
            st.rename(name);
            st.setColor(color);
            const res = await push();
            if (res === 'name-taken') {
              st.rename(old);
              err.textContent = `„${name}“ ist schon vergeben.`;
              push();
              return;
            }
            close();
            toast('Gespeichert!', 'win');
            render();
          },
        },
      ],
    });
  }

  render();
  const off = st.on('stats', render);
  return () => off();
}
