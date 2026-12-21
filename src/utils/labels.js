import { APPOINTMENT_STATUS, ROLES } from '../models/enums.js';

export const ROLE_LABELS = Object.freeze({
  [ROLES.PATIENT]: 'مريض',
  [ROLES.RECEPTION]: 'استقبال',
  [ROLES.DOCTOR]: 'طبيب',
});

export const APPOINTMENT_STATUS_LABELS = Object.freeze({
  [APPOINTMENT_STATUS.PENDING]: 'بانتظار التأكيد',
  [APPOINTMENT_STATUS.CONFIRMED]: 'مؤكد',
  [APPOINTMENT_STATUS.CHECKED_IN]: 'تم تسجيل الوصول',
  [APPOINTMENT_STATUS.WAITING]: 'في قائمة الانتظار',
  [APPOINTMENT_STATUS.IN_CONSULTATION]: 'قيد الكشف',
  [APPOINTMENT_STATUS.COMPLETED]: 'تم الكشف',
  [APPOINTMENT_STATUS.CANCELLED]: 'أُلغي',
});

/**
 * Presentation-only mapping from a specialty id to a shared icon name.
 * Keeps the mock/domain data free of UI concerns; unknown ids fall back to a
 * neutral medical glyph so new specialties always render something sensible.
 */
export const SPECIALTY_ICON_NAMES = Object.freeze({
  sp_cardio: 'heart',
  sp_ortho: 'bone',
  sp_peds: 'baby',
  sp_internal: 'stethoscope',
  sp_derma: 'sparkles',
  sp_obgyn: 'female',
});

/**
 * Shared icon name for a specialty id.
 * @param {string} specialtyId
 */
export function specialtyIconName(specialtyId) {
  return SPECIALTY_ICON_NAMES[specialtyId] ?? 'stethoscope';
}

/**
 * Landing route for a given role.
 * @param {string|null} role
 */
export function roleHomePath(role) {
  switch (role) {
    case ROLES.RECEPTION:
      return '/reception';
    case ROLES.DOCTOR:
      return '/doctor';
    case ROLES.PATIENT:
      return '/dashboard';
    default:
      return '/';
  }
}
