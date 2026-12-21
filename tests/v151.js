// Tests für Version 1.5.1: QR-Code und Übertragungs-Code.

import { qrMatrix, qrSvg, parseCode } from '../js/qr.js';

export function v151Tests(t) {
  // ---------- QR-Code
  const finderOk = (m, r0, c0) => {
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      if (m[r0 + r][c0 + c] !== (ring !== 2)) return false;
    }
    return true;
  };
  const shape = (m) => m.every((row) => row.length === m.length);
  const timingOk = (m) => {
    for (let i = 8; i < m.length - 8; i++) if (m[6][i] !== (i % 2 === 0) || m[i][6] !== (i % 2 === 0)) return false;
    return true;
  };
  const small = qrMatrix('HELLO');
  t('QR: kurzer Text passt in Version 1 (21 × 21)', small.length === 21 && shape(small));
  t('QR: drei Suchmuster in den Ecken', finderOk(small, 0, 0) && finderOk(small, 0, 14) && finderOk(small, 14, 0));
  t('QR: Taktlinien abwechselnd hell/dunkel', timingOk(small));
  t('QR: festes dunkles Modul neben dem unteren Suchmuster', small[small.length - 8][8] === true);
  const link = `https://paulmaenner288-afk.github.io/friends-casino/#/uebertragen/${'a1b2c3d4e5f6g7h8'}.${'k'.repeat(32)}`;
  const big = qrMatrix(link);
  t('QR: Übertragungs-Link → Version 7 (45 × 45)', big.length === 45 && shape(big), `${link.length} Zeichen → ${big.length}`);
  t('QR: Version 7 hat Ausrichtungsmuster in der Mitte', big[22][22] === true && big[21][22] === false && big[20][22] === true);
  t('QR: gleiche Eingabe → gleicher Code', JSON.stringify(qrMatrix(link)) === JSON.stringify(big));
  t('QR: Umlaute (UTF-8) gehen', qrMatrix('Spielstand für Jörg').length >= 21);
  let tooLong = false;
  try { qrMatrix('x'.repeat(2000)); } catch { tooLong = true; }
  t('QR: zu langer Text wird abgelehnt statt kaputt gezeichnet', tooLong);
  const svg = qrSvg('HELLO');
  t('QR: SVG mit Ruhezone (21 + 8)', svg.startsWith('<svg') && svg.includes('viewBox="0 0 29 29"'));

  // ---------- Übertragungs-Code erkennen
  const code = 'a1b2c3d4e5f6g7h8.0123456789abcdef0123456789abcdef';
  t('Übertragung: Code aus ganzem Link', parseCode(`https://x.example/casino/#/uebertragen/${code}`) === code);
  t('Übertragung: Code mit Text drumherum (z. B. aus Nachricht)', parseCode(`Hier mein Link: https://x/#/uebertragen/${code} 👍`) === code);
  t('Übertragung: nur der Code', parseCode(` ${code}\n`) === code);
  t('Übertragung: Unsinn → nichts', parseCode('hallo welt') === null && parseCode('') === null && parseCode(null) === null);
  t('Übertragung: zu kurzes Token → nichts', parseCode('a1b2c3d4e5f6g7h8.abc') === null);
}
