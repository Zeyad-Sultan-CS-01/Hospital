import { ROLES } from '../models/enums.js';

const unsplash = (photoId) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=720&q=82`;

/** Stable portrait URLs keyed by the same IDs used by the mock doctor records. */
export const DOCTOR_PROFILE_PHOTOS = Object.freeze({
  dr_1: unsplash('photo-1612349317150-e413f6a5b16d'),
  dr_2: unsplash('photo-1559839734-2b71ea197ec2'),
  dr_3: unsplash('photo-1622253692010-333f2da6031d'),
  dr_4: unsplash('photo-1594824476967-48c8b964273f'),
  dr_5: unsplash('photo-1642975967602-653d378f3b5b'),
  dr_6: unsplash('photo-1651008376811-b90baee60c1f'),
  dr_7: unsplash('photo-1582750433449-648ed127bb54'),
  dr_8: unsplash('photo-1758691462651-611d730c5272'),
  dr_9: unsplash('photo-1673865641073-4479f93a7776'),
  dr_10: unsplash('photo-1758691463384-771db2f192b3'),
});

/** Demo receptionist portrait, separate from the doctor photo set. */
export const RECEPTION_PROFILE_PHOTOS = Object.freeze({
  u_reception_1: unsplash('photo-1577511757985-6c9f8518fc7b'),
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
