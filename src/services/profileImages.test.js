import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../models/enums.js';
import {
  DOCTOR_PROFILE_PHOTOS,
  PROFILE_FALLBACKS,
  RECEPTION_PROFILE_PHOTOS,
  getProfileFallbackUrl,
  getProfilePhotoUrl,
} from './profileImages.js';

describe('profile image resolution', () => {
  it('uses a mapped image for each demo doctor and receptionist', () => {
    for (const [id, photoUrl] of Object.entries(DOCTOR_PROFILE_PHOTOS)) {
      expect(getProfilePhotoUrl({ id, role: ROLES.DOCTOR })).toBe(photoUrl);
      expect(photoUrl).toMatch(/^\/images\/doctors\/doctor-\d{2}\.webp$/);
      expect(photoUrl).not.toMatch(/^https?:\/\//);
      expect(existsSync(resolve(process.cwd(), 'public', photoUrl.slice(1)))).toBe(true);
    }
    // Four suitable female portraits are available for five female demo
    // doctors, so exactly one local portrait is intentionally reused.
    expect(new Set(Object.values(DOCTOR_PROFILE_PHOTOS)).size).toBe(9);
    expect(getProfilePhotoUrl({ id: 'u_reception_1', role: ROLES.RECEPTION })).toBe(
      RECEPTION_PROFILE_PHOTOS.u_reception_1,
    );
    expect(RECEPTION_PROFILE_PHOTOS.u_reception_1).not.toMatch(/^https?:\/\//);
    expect(RECEPTION_PROFILE_PHOTOS.u_reception_1).not.toBe(DOCTOR_PROFILE_PHOTOS.dr_1);
  });

  it('prefers a supplied profile URL and resolves role-specific fallbacks', () => {
    const suppliedUrl = '/uploads/profile.png';
    expect(getProfilePhotoUrl({ id: 'dr_1', role: ROLES.DOCTOR, photoUrl: suppliedUrl })).toBe(
      suppliedUrl,
    );
    expect(getProfileFallbackUrl(ROLES.DOCTOR)).toBe(PROFILE_FALLBACKS[ROLES.DOCTOR]);
    expect(getProfileFallbackUrl(ROLES.RECEPTION)).toBe(PROFILE_FALLBACKS[ROLES.RECEPTION]);
    expect(getProfileFallbackUrl(ROLES.PATIENT)).toBe('');
    expect(getProfilePhotoUrl(null)).toBe('');
  });
});
