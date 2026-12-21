import { describe, expect, it } from 'vitest';
import { isValidEgyptianMobile, normalizePhone } from './phone.js';

describe('Egyptian mobile phone validation and normalization', () => {
  it('accepts and normalizes valid Egyptian mobile prefixes and scripts', () => {
    const validInputs = [
      ['01012345678', '201012345678'],
      ['01112345678', '201112345678'],
      ['01212345678', '201212345678'],
      ['01512345678', '201512345678'],
      ['010 1234-5678', '201012345678'],
      ['+201012345678', '201012345678'],
      ['+20 (10) 1234 5678', '201012345678'],
      ['00201012345678', '201012345678'],
      ['20 10 1234 5678', '201012345678'],
      ['٠١٠١٢٣٤٥٦٧٨', '201012345678'],
      ['٠١٠-١٢٣٤-٥٦٧٨', '201012345678'],
      ['۰۱۰ (۱۲۳۴) ۵۶۷۸', '201012345678'],
      ['+٢٠١٠١٢٣٤٥٦٧٨', '201012345678'],
    ];

    for (const [input, expected] of validInputs) {
      expect(isValidEgyptianMobile(input)).toBe(true);
      expect(normalizePhone(input)).toBe(expected);
    }
  });

  it('rejects empty, landline, short, Saudi, non-mobile, and alphabetic inputs', () => {
    const invalidInputs = [
      '',
      'abc',
      '123',
      '123456789',
      '0101234567',
      '010123456789',
      '01312345678',
      '0223456789',
      '0234567890',
      '0501234567',
      '0512345678',
      '966501234567',
      '+966501234567',
      '00966501234567',
      '01012345678abc',
      '++201012345678',
    ];

    for (const input of invalidInputs) {
      expect(isValidEgyptianMobile(input)).toBe(false);
      expect(normalizePhone(input)).toBe('');
    }
  });
});
