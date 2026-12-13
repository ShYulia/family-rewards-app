// Left-to-right isolate: keeps "−13 ₪" together as one unit inside Hebrew (RTL) text.
const LRI = '\u2066';
const PDI = '\u2069';

/** Wallet amounts are stored in agorot (integers): 2700 = 27 ₪. */
export function formatIls(agorot: number, signed = false): string {
  const sign = signed ? (agorot > 0 ? '+' : agorot < 0 ? '−' : '') : agorot < 0 ? '−' : '';
  const abs = Math.abs(agorot);
  const shekels = abs % 100 === 0 ? String(abs / 100) : (abs / 100).toFixed(2);
  return `${LRI}${sign}${shekels} ₪${PDI}`;
}

/** Largest single manual entry: 10,000 ₪ (the security rules allow the same). */
export const MAX_ENTRY_AGOROT = 1_000_000;

/** "12", "12.5", "12,90" → agorot. Returns null for anything that isn't a positive amount up to 10,000 ₪. */
export function parseIls(input: string): number | null {
  const cleaned = input.trim().replace(',', '.').replace(/[₪\s]/g, '');
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(cleaned)) return null;
  const agorot = Math.round(Number(cleaned) * 100);
  return agorot > 0 && agorot <= MAX_ENTRY_AGOROT ? agorot : null;
}
