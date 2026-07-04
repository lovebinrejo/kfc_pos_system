import crypto from 'node:crypto';

function computeEan13CheckDigit(digits12: string): number {
  const sum = digits12
    .split('')
    .reduce((acc, digit, index) => acc + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10;
}

/** Generates a valid, random EAN-13 barcode value (13 numeric digits including check digit). */
export function generateEan13Barcode(): string {
  const digits12 = Array.from({ length: 12 }, () => crypto.randomInt(0, 10)).join('');
  return `${digits12}${computeEan13CheckDigit(digits12)}`;
}
