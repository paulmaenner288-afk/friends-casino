// Tests für Version 1.6.1: Chips senden (Absender im Geschenk-Dialog).

import * as st from '../js/state.js';

export function v161Tests(t) {
  t('Geschenk von Spieler: Absender „Von Paul“', st.giftFrom({ id: 'p-abcdefgh12345678', sender: 'Paul', amount: 5000 }) === 'Von Paul');
  t('Geschenk vom Casino bleibt „Vom Friends Casino“', st.giftFrom({ id: 'g-joni-supporter', sender: 'Paul', amount: 50000 }) === 'Vom Friends Casino');
  t('Geschenk ohne Absender: Casino', st.giftFrom({ id: 'p-abcdefgh12345678', sender: '', amount: 1 }) === 'Vom Friends Casino' && st.giftFrom(null) === 'Vom Friends Casino');
}
