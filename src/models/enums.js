/**
 * Shared enums for the application domain.
 * Using frozen objects keeps values discoverable and prevents accidental mutation.
 */

/** User roles supported by the demo guard. */
export const ROLES = Object.freeze({
  PATIENT: 'patient',
  RECEPTION: 'reception',
  DOCTOR: 'doctor',
});

/** Appointment lifecycle statuses. */
export const APPOINTMENT_STATUS = Object.freeze({
  PENDING: 'pending', // منتظر
  CONFIRMED: 'confirmed',
  CHECKED_IN: 'checked_in',
  WAITING: 'waiting',
  IN_CONSULTATION: 'in_consultation',
  COMPLETED: 'completed', // تم الكشف
  CANCELLED: 'cancelled', // أُلغي
});

/** Allowed appointment workflow transitions. Completion requires an active consultation. */
export const APPOINTMENT_STATUS_TRANSITIONS = Object.freeze({
  [APPOINTMENT_STATUS.PENDING]: Object.freeze([
    APPOINTMENT_STATUS.CONFIRMED,
    APPOINTMENT_STATUS.CHECKED_IN,
    APPOINTMENT_STATUS.CANCELLED,
  ]),
  [APPOINTMENT_STATUS.CONFIRMED]: Object.freeze([
    APPOINTMENT_STATUS.CHECKED_IN,
    APPOINTMENT_STATUS.CANCELLED,
  ]),
  [APPOINTMENT_STATUS.CHECKED_IN]: Object.freeze([
    APPOINTMENT_STATUS.WAITING,
    APPOINTMENT_STATUS.CANCELLED,
  ]),
  [APPOINTMENT_STATUS.WAITING]: Object.freeze([
    APPOINTMENT_STATUS.IN_CONSULTATION,
    APPOINTMENT_STATUS.CANCELLED,
  ]),
  [APPOINTMENT_STATUS.IN_CONSULTATION]: Object.freeze([APPOINTMENT_STATUS.COMPLETED]),
  [APPOINTMENT_STATUS.COMPLETED]: Object.freeze([]),
  [APPOINTMENT_STATUS.CANCELLED]: Object.freeze([]),
});

/** Array of all role values (useful for guards and selects). @type {string[]} */
export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

/** All workflow values available to reception appointment management. @type {string[]} */
export const APPOINTMENT_STATUS_VALUES = Object.freeze(Object.values(APPOINTMENT_STATUS));
