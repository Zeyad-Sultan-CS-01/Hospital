import { ROLES } from '../models/enums.js';

const localDoctorPhoto = (filename) => `/images/doctors/${filename}`;

/** Stable local portrait paths keyed by the same IDs used by the mock doctor records. */
export const DOCTOR_PROFILE_PHOTOS = Object.freeze({
  dr_1: localDoctorPhoto('doctor-01.webp'),
  dr_2: localDoctorPhoto('doctor-02.webp'),
  dr_3: localDoctorPhoto('doctor-03.webp'),
  dr_4: localDoctorPhoto('doctor-04.webp'),
  dr_5: localDoctorPhoto('doctor-05.webp'),
  // doctor-06 and doctor-08 are male portraits; use the inspected female
  // replacements already in the local set for the two female records below.
  dr_6: localDoctorPhoto('doctor-09.webp'),
  dr_7: localDoctorPhoto('doctor-06.webp'),
  dr_8: localDoctorPhoto('doctor-07.webp'),
  // The local set contains four inspected female portraits for five female
  // doctors, so this is the single documented necessary reuse.
  dr_9: localDoctorPhoto('doctor-02.webp'),
  dr_10: localDoctorPhoto('doctor-10.webp'),
});

/** Demo receptionist accounts fall back to local placeholder/initials instead of external photos. */
export const RECEPTION_PROFILE_PHOTOS = Object.freeze({
  u_reception_1: '',
});

export const PROFILE_FALLBACKS = Object.freeze({
  [ROLES.DOCTOR]: '/doctor-placeholder.svg',
  [ROLES.RECEPTION]: '/reception-placeholder.svg',
});

/** Prefer the user's own profile URL, then resolve the demo record by role + ID. */
export function getProfilePhotoUrl(user) {
  if (!user) return '';
  if (typeof user.photoUrl === 'string' && user.photoUrl) return user.photoUrl;

  if (user.role === ROLES.DOCTOR) return DOCTOR_PROFILE_PHOTOS[user.id] ?? '';
  if (user.role === ROLES.RECEPTION) return RECEPTION_PROFILE_PHOTOS[user.id] ?? '';
  return '';
}

export function getProfileFallbackUrl(role) {
  return PROFILE_FALLBACKS[role] ?? '';
}
