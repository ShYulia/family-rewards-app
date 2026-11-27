import { describe, expect, it } from '@jest/globals';
import { daysBetween, israelDate, israelDstBounds, israelOffsetHours, israelParts, israelTime, shortDate } from './dates';

describe('Israel time', () => {
  it('knows the 2026 daylight-time dates', () => {
    const { start, end } = israelDstBounds(2026);
    // DST 2026: Friday 27 March 02:00 IST -> Sunday 25 October 02:00 IDT
    expect(new Date(start).toISOString()).toBe('2026-03-27T00:00:00.000Z');
    expect(new Date(end).toISOString()).toBe('2026-10-24T23:00:00.000Z');
  });

  it('knows the 2025 and 2027 daylight-time dates', () => {
    expect(new Date(israelDstBounds(2025).start).toISOString()).toBe('2025-03-28T00:00:00.000Z');
    expect(new Date(israelDstBounds(2025).end).toISOString()).toBe('2025-10-25T23:00:00.000Z');
    expect(new Date(israelDstBounds(2027).start).toISOString()).toBe('2027-03-26T00:00:00.000Z');
    expect(new Date(israelDstBounds(2027).end).toISOString()).toBe('2027-10-30T23:00:00.000Z');
  });

  it('uses UTC+2 in winter and UTC+3 in summer', () => {
    expect(israelOffsetHours(new Date('2026-11-27T12:00:00Z'))).toBe(2);
    expect(israelOffsetHours(new Date('2026-07-01T12:00:00Z'))).toBe(3);
  });

  it('changes the calendar day at Israeli midnight, not UTC midnight', () => {
    // 22:30 UTC in winter is 00:30 the next day in Israel.
    expect(israelDate(new Date('2026-11-27T22:30:00Z'))).toBe('2026-11-28');
    expect(israelDate(new Date('2026-11-27T21:59:00Z'))).toBe('2026-11-27');
    // 21:30 UTC in summer is 00:30 the next day in Israel.
    expect(israelDate(new Date('2026-07-01T21:30:00Z'))).toBe('2026-07-02');
  });

  it('gives weekday and time', () => {
    const p = israelParts(new Date('2026-11-27T17:30:00Z')); // Friday 19:30 in Israel
    expect(p.weekday).toBe(5);
    expect(israelTime(new Date('2026-11-27T17:30:00Z'))).toBe('19:30');
  });

  it('formats and compares local dates', () => {
    expect(shortDate('2026-11-07')).toBe('07.11');
    expect(daysBetween('2026-11-27', '2026-11-28')).toBe(1);
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
  });
});
