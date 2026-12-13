import { describe, expect, it } from '@jest/globals';
import { formatIls as formatIsolated, parseIls } from './money';

const formatIls = (agorot: number, signed?: boolean) => {
  const text = formatIsolated(agorot, signed);
  expect(text.startsWith('\u2066') && text.endsWith('\u2069')).toBe(true);
  return text.slice(1, -1);
};

describe('money formatting', () => {
  it('formats whole and partial shekels', () => {
    expect(formatIls(2700)).toBe('27 ₪');
    expect(formatIls(1290)).toBe('12.90 ₪');
    expect(formatIls(-1300, true)).toBe('−13 ₪');
    expect(formatIls(1700, true)).toBe('+17 ₪');
    expect(formatIls(0)).toBe('0 ₪');
  });

  it('parses what parents type', () => {
    expect(parseIls('13')).toBe(1300);
    expect(parseIls('12.9')).toBe(1290);
    expect(parseIls('12,90')).toBe(1290);
    expect(parseIls(' 5 ₪ ')).toBe(500);
    expect(parseIls('0')).toBeNull();
    expect(parseIls('-3')).toBeNull();
    expect(parseIls('abc')).toBeNull();
    expect(parseIls('1.234')).toBeNull();
    expect(parseIls('100')).toBe(10000);
    expect(parseIls('2500')).toBe(250000);
    expect(parseIls('10000')).toBe(1000000);
    expect(parseIls('10000.01')).toBeNull();
    expect(parseIls('25000')).toBeNull();
  });
});
