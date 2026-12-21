import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  generateAppointmentQrReference,
  generateUniqueAppointmentQrReference,
  isAppointmentQrReference,
} from './appointmentQrReference.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Appointment QR reference generation', () => {
  it('creates a 256-bit opaque reference with a versioned format', () => {
    const reference = generateAppointmentQrReference();

    expect(reference).toMatch(/^apqr_v1_[a-f0-9]{64}$/);
    expect(isAppointmentQrReference(reference)).toBe(true);
    expect(isAppointmentQrReference('apqr_v1_patient-phone')).toBe(false);
  });

  it('retries collisions and fails safely when the randomness source keeps colliding', () => {
    const collision = `apqr_v1_${'09'.repeat(32)}`;
    const random = vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation((bytes) => {
      bytes.fill(9);
      return bytes;
    });

    expect(() => generateUniqueAppointmentQrReference(new Set([collision]))).toThrow();
    expect(random).toHaveBeenCalledTimes(16);
  });

  it('returns another value when an initial random candidate collides', () => {
    let callCount = 0;
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation((bytes) => {
      callCount += 1;
      bytes.fill(callCount === 1 ? 9 : 10);
      return bytes;
    });

    expect(generateUniqueAppointmentQrReference(new Set([`apqr_v1_${'09'.repeat(32)}`]))).toBe(
      `apqr_v1_${'0a'.repeat(32)}`,
    );
  });

  it('fails safely if cryptographic randomness is unavailable', () => {
    vi.stubGlobal('crypto', undefined);

    expect(() => generateAppointmentQrReference()).toThrow('لا يدعم إنشاء معرّف QR آمن');
  });
});
