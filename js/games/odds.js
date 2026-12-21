// Gemeinsame Rechen-Helfer für Quoten und Auszahlungen.

/** Binomialkoeffizient „n über k“ (als Kommazahl, exakt bis ~2^53). */
export function C(n, k) {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/** Auszahlung für Einsatz × Faktor; Bruchteile werden abgerundet. */
export const pay = (bet, mult) => Math.floor(bet * mult + 1e-7);

/** Auf 2 Nachkommastellen abrunden (Multiplikatoren). */
export const floor2 = (x) => Math.floor(x * 100 + 1e-7) / 100;

/** 1.5 → „1,50×“ */
export const multText = (m, digits = 2) => `${m.toFixed(digits).replace('.', ',')}×`;

/** 0.9632 → „96,32 %“ */
export const pctText = (x, digits = 2) => `${(x * 100).toFixed(digits).replace('.', ',')} %`;
