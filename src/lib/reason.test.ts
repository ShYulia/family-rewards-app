import { describe, expect, it } from '@jest/globals';
import { cleanReason, MAX_TEXT, REASON_SUGGESTIONS } from './reason';

describe('cleanReason (D87)', () => {
  it('rejects empty and whitespace-only reasons', () => {
    for (const bad of ['', ' ', '   ', '\n', '\t \n ', null, undefined]) expect(cleanReason(bad)).toBeNull();
  });
  it('keeps a real reason, trimmed', () => {
    expect(cleanReason('  זרקה חפצים \n')).toBe('זרקה חפצים');
    expect(cleanReason('א')).toBe('א');
  });
  it('caps the length like the rules do', () => {
    expect(cleanReason('x'.repeat(400))).toHaveLength(MAX_TEXT);
  });
  it('every quick pick is a valid reason', () => {
    for (const s of REASON_SUGGESTIONS) expect(cleanReason(s)).toBe(s);
  });
});
