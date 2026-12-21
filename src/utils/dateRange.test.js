import { describe, expect, it } from 'vitest';
import { getDayRange, getMonthRange, getWeekRange } from './dateRange.js';

describe('date ranges', () => {
  it('returns a single day', () => {
    expect(getDayRange('2026-12-20')).toEqual({ start: '2026-12-20', end: '2026-12-20' });
  });

  it('starts weeks on Saturday and ends on Friday', () => {
    expect(getWeekRange('2026-12-20')).toEqual({ start: '2026-12-19', end: '2026-12-25' });
  });

  it('returns calendar month boundaries', () => {
    expect(getMonthRange('2026-12-20')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(getMonthRange('2024-02-10')).toEqual({ start: '2024-02-01', end: '2024-02-29' });
  });

  it('handles a month crossing the year boundary', () => {
    expect(getMonthRange('2027-01-03')).toEqual({ start: '2027-01-01', end: '2027-01-31' });
    expect(getWeekRange('2027-01-01')).toEqual({ start: '2026-12-26', end: '2027-01-01' });
  });
});
