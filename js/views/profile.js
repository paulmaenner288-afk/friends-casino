// Spielerprofil: Statistiken, Abzeichen, Name/Farbe, Gerätewechsel.

import { el, fmt, cleanName } from '../util.js';
import * as st from '../state.js';
import { ACHIEVEMENTS } from '../achievements.js';
import { push } from '../sync.js';
import { transferPanel } from '../transfer.js';
import { chipIcon, modal } from '../ui.js';
import { toast } from '../fx.js';
import { sfx, isMuted, setMuted } from '../audio.js';
import { AVATARS, THEMES, BIO_MAX, avatarEl, nameEl, bioEl, titleEl, streakGrid, rewardList, souvenirShelf, achievement, profileHref } from '../profile-ui.js';
import { CASINO_TITLE, REWARDS, titleNumber, topStreak, unlockedWith } from '../streaks-logic.js';
import { value as casinoValue } from '../casino/logic.js';
import { casinoPanel } from '../casino/card.js';
import { ITEMS, itemsToMask } from '../tour-logic.js';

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
        avatarEl(meP(), '.avatar--xl'),
        el('div.profile-head__who',
          nameEl(meP(), 'h1'),
          titleEl(meP()),
          bioEl(meP(), '.pbio--lg'),
          el('p.muted', `Im Casino seit ${since}`),
          el('div.profile-head__actions',
            el('button.btn.btn--gold.btn--sm', { type: 'button', onclick: editProfile }, '✏️ Profil anpassen'),
            el('a.btn.btn--ghost.btn--sm', { href: profileHref(S.id) }, '👁 So sehen dich andere'),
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

      casinoPanel(meP(), true),

      el('section.panel',
        el('div.panel__head', el('h2', '🔥 Serien-Rekorde'), el('span.link', 'in Folge richtig')),
        streakGrid(s.c),
        el('p.muted.srec__note', 'Ein Rekord aus einem dieser Spiele schaltet Rahmen, Titel und Münz-Designs frei (nur Optik, keine Chips):'),
        rewardList(s.c)),

      el('section.panel',
        el('div.panel__head', el('h2', '🧭 Casino-Tour'), el('span.link', `${fmt(S.tours.n)} ${S.tours.n === 1 ? 'Tour' : 'Touren'} geschafft`)),
        el('p.muted.srec__note', `Sammelstücke aus den Schatzkisten: ${S.tours.items.length} von ${ITEMS.length}`),
        souvenirShelf(itemsToMask(S.tours.items), { all: true })),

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

      transferPanel(),
      el('a.admin-link', { href: '#/admin' }, '🔒 Admin'),
    );
  };

  /** Ich als Spieler-Datensatz (für Profilbild & Namen). */
  function meP(over = {}) {
    const S = st.player();
    const pr = { ...st.profile(), ...over };
    return { id: S.id, name: over.name ?? S.name, info: { color: over.color ?? S.color, avatar: pr.avatar, theme: pr.theme, badge: pr.badge && S.ach[pr.badge] ? pr.badge : null, bio: pr.bio, c: { ...S.stats.c, title: titleNumber(pr.title, topStreak(S.stats.c), st.casinoFinished()), casino: casinoValue(S.casino) } } };
  }

  function editProfile() {
    const S = st.player();
    const cur = st.profile();
    const top = topStreak(S.stats.c);
    const draft = { title: cur.title, name: S.name, color: S.color, avatar: cur.avatar, theme: cur.theme, badge: cur.badge && S.ach[cur.badge] ? cur.badge : null, bio: cur.bio };
    const preview = el('div.pedit__preview');
    const paintPreview = () => {
      const p = meP(draft);
      preview.replaceChildren(avatarEl(p, '.avatar--lg'), el('div.pedit__who', nameEl(p), titleEl(p), bioEl(p) || el('span.pbio.is-empty', 'Noch kein Status')));
    };
    const pick = (box, attr, val) => box.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(val))));

    const input = el('input.input', { type: 'text', maxlength: 16, value: S.name, 'aria-label': 'Spielername', oninput: (e) => { draft.name = e.target.value; paintPreview(); } });
    const bio = el('input.input', { type: 'text', maxlength: BIO_MAX, value: draft.bio, placeholder: 'z. B. „Heute knack ich den Jackpot!“', 'aria-label': 'Status', oninput: (e) => { draft.bio = st.cleanBio(e.target.value); count.textContent = `${[...e.target.value].length}/${BIO_MAX}`; paintPreview(); } });
    const count = el('small.pedit__count', `${[...draft.bio].length}/${BIO_MAX}`);
    const err = el('p.form-error', { role: 'alert' });

    const avatars = el('div.pedit__avatars', { role: 'group', 'aria-label': 'Profilbild' },
      el('button.pedit__av', { type: 'button', dataset: { v: '' }, 'aria-pressed': String(!draft.avatar), 'aria-label': 'Anfangsbuchstabe', onclick: () => { draft.avatar = null; pick(avatars, 'avatar', ''); paintPreview(); } }, S.name.slice(0, 1).toUpperCase()),
      ...Object.entries(AVATARS).map(([k, e]) => el('button.pedit__av', { type: 'button', dataset: { v: k }, 'aria-pressed': String(draft.avatar === k), 'aria-label': `Profilbild ${e}`, onclick: () => { draft.avatar = k; pick(avatars, 'avatar', k); paintPreview(); sfx.click(); } }, e)));
    const colors = el('div.swatches', st.COLORS.map((c) => el('button.swatch', {
      type: 'button', dataset: { v: c }, style: { '--c': c }, 'aria-pressed': String(c === draft.color), 'aria-label': `Farbe ${c}`,
      onclick: () => { draft.color = c; pick(colors, 'color', c); paintPreview(); },
    })));
    const themes = el('div.pedit__themes', { role: 'group', 'aria-label': 'Rahmen' },
      el('button.pedit__theme', { type: 'button', dataset: { v: '' }, 'aria-pressed': String(!draft.theme), onclick: () => { draft.theme = null; pick(themes, 'theme', ''); paintPreview(); } }, el('i', { style: { background: 'rgba(255,255,255,0.15)' } }), 'Ohne'),
      ...Object.entries(THEMES).map(([k, t]) => el('button.pedit__theme', { type: 'button', disabled: !!t.need && top < t.need, title: t.need && top < t.need ? `Ab einer ${t.need}er-Serie` : t.name, dataset: { v: k }, 'aria-pressed': String(draft.theme === k), onclick: () => { draft.theme = k; pick(themes, 'theme', k); paintPreview(); sfx.click(); } }, el('i', { style: { background: `linear-gradient(135deg, ${t.a}, ${t.b})` } }), t.need && top < t.need ? `🔒 ${t.name} (${t.need}er-Serie)` : t.name)));
    const titles = el('div.pedit__badges', { role: 'group', 'aria-label': 'Titel' },
      el('button.pedit__badge', { type: 'button', dataset: { v: '' }, 'aria-pressed': String(!draft.title), onclick: () => { draft.title = null; pick(titles, 'title', ''); paintPreview(); } }, 'Keiner'),
      ...REWARDS.map((r) => { const open = unlockedWith(top, r); return el('button.pedit__badge', { type: 'button', disabled: !open, dataset: { v: r.title }, 'aria-pressed': String(draft.title === r.title), onclick: () => { draft.title = r.title; pick(titles, 'title', r.title); paintPreview(); sfx.click(); } }, open ? r.titleName : `🔒 ${r.titleName} (${r.need}er-Serie)`); }),
      el('button.pedit__badge', { type: 'button', disabled: !st.casinoFinished(), dataset: { v: CASINO_TITLE.title }, 'aria-pressed': String(draft.title === CASINO_TITLE.title), onclick: () => { draft.title = CASINO_TITLE.title; pick(titles, 'title', CASINO_TITLE.title); paintPreview(); sfx.click(); } }, st.casinoFinished() ? CASINO_TITLE.titleName : `🔒 ${CASINO_TITLE.titleName} (Mein Casino fertig)`));
    const mine = Object.keys(S.ach).map(achievement).filter(Boolean);
    const badges = mine.length
      ? el('div.pedit__badges', { role: 'group', 'aria-label': 'Lieblingsabzeichen' },
        el('button.pedit__badge', { type: 'button', dataset: { v: '' }, 'aria-pressed': String(!draft.badge), onclick: () => { draft.badge = null; pick(badges, 'badge', ''); paintPreview(); } }, 'Keins'),
        ...mine.map((a) => el('button.pedit__badge', { type: 'button', dataset: { v: a.id }, title: a.desc, 'aria-pressed': String(draft.badge === a.id), onclick: () => { draft.badge = a.id; pick(badges, 'badge', a.id); paintPreview(); sfx.click(); } }, `${a.icon} ${a.name}`)))
      : el('p.muted', 'Noch keine Abzeichen – spiel ein paar Runden, dann kannst du hier dein liebstes zeigen.');
    paintPreview();

    modal({
      title: 'Profil anpassen',
      cls: 'modal--pedit',
      body: el('div.form.pedit',
        preview,
        el('label.field', el('span', 'Spielername'), input),
        el('label.field', el('span', 'Status', count), bio),
        el('div.field', el('span', 'Profilbild'), avatars),
        el('div.field', el('span', 'Farbe'), colors),
        el('div.field', el('span', 'Rahmen'), themes),
        el('div.field', el('span', 'Titel'), titles),
        el('div.field', el('span', 'Lieblingsabzeichen'), badges),
        el('p.muted.pedit__note', 'Bild, Rahmen, Titel, Status und Abzeichen sehen alle in der Rangliste, bei den Freunden und in deinem Profil.'),
        err),
      actions: [
        { label: 'Abbrechen' },
        {
          label: 'Speichern', cls: 'btn--gold', keep: true,
          onClick: async (close) => {
            const name = cleanName(input.value);
            if (name.length < 2) { err.textContent = 'Bitte mindestens 2 Zeichen.'; return; }
            const old = S.name;
            st.rename(name);
            st.setColor(draft.color);
            st.setProfile({ avatar: draft.avatar, theme: draft.theme, badge: draft.badge, bio: draft.bio, title: draft.title });
            const res = await push();
            if (res === 'name-taken') {
              st.rename(old);
              err.textContent = `„${name}“ ist schon vergeben.`;
              push();
              return;
            }
            close();
            toast('Profil gespeichert!', 'win');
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
