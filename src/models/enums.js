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
  COMPLETED: 'completed', // تم الكشف
  CANCELLED: 'cancelled', // أُلغي
});

/** Array of all role values (useful for guards and selects). @type {string[]} */
export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

/** Array of all appointment status values. @type {string[]} */
export const APPOINTMENT_STATUS_VALUES = Object.freeze(Object.values(APPOINTMENT_STATUS));
