import { describe, expect, it } from 'vitest';
import { formatArabicDate, formatArabicDateShort, maskPhone, todayISO } from './format.js';

describe('maskPhone', () => {
  it('masks the middle of a full phone number', () => {
    expect(maskPhone('01012345678')).toBe('0101***678');
  });

  it('leaves short values unchanged', () => {
    expect(maskPhone('12345')).toBe('12345');
  });

  it('handles missing values', () => {
    expect(maskPhone(undefined)).toBe('');
  });
});

describe('todayISO', () => {
  it('returns a local YYYY-MM-DD date', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('formatArabicDate', () => {
  it('returns an empty string for missing input', () => {
    expect(formatArabicDate('')).toBe('');
  });

  it('returns the raw value for an invalid date', () => {
    expect(formatArabicDate('not-a-date')).toBe('not-a-date');
  });

  it('formats a valid ISO date with Latin numerals', () => {
    const formatted = formatArabicDate('2026-01-15');
    expect(formatted).toContain('2026');
    expect(formatted).toMatch(/[0-9]/);
  });

  it('formats a short date', () => {
    const formatted = formatArabicDateShort('2026-01-15');
    expect(formatted).not.toBe('');
    expect(formatted).toMatch(/[0-9]/);
  });
});
