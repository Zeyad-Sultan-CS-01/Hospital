import { describe, expect, it } from 'vitest';
import { matchesArabicSearch, normalizeArabicSearch } from './arabicSearch.js';

describe('arabicSearch', () => {
  it('normalizes definite article, hamza variants, taa marbuta, yaa, diacritics, and case', () => {
    expect(matchesArabicSearch('القلب والأوعية', 'قلب')).toBe(true);
    expect(matchesArabicSearch('أمراض قلب', 'القلب')).toBe(true);
    expect(matchesArabicSearch('أطفال', 'اطفال')).toBe(true);
    expect(matchesArabicSearch('إصابات', 'اصابات')).toBe(true);
    expect(matchesArabicSearch('آلام', 'الام')).toBe(true);
    expect(matchesArabicSearch('الباطنة', 'باطنه')).toBe(true);
    expect(matchesArabicSearch('الـبَاطِنَة', 'باطنه')).toBe(true);
    expect(matchesArabicSearch('مستشفى', 'مستشفي')).toBe(true);
    expect(normalizeArabicSearch('Cardio Clinic')).toBe('cardio clinic');
    expect(matchesArabicSearch('Cardio Clinic', 'cardio')).toBe(true);
  });

  it('returns false when query does not match normalized text', () => {
    expect(matchesArabicSearch('القلب والأوعية', 'عظام')).toBe(false);
  });
});
