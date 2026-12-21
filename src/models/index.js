/**
 * Domain models for the hospital appointment system.
 *
 * This project uses plain JavaScript, so models are documented with JSDoc
 * typedefs. Editors/IDEs surface these as real types without a TypeScript build.
 */

export * from './enums.js';

/**
 * @typedef {Object} Specialty
 * @property {string} id
 * @property {string} name         العرض بالعربية
 * @property {string} description
 * @property {number} doctorCount
 */

/**
 * @typedef {Object} Doctor
 * @property {string} id
 * @property {string} name
 * @property {'male'|'female'} gender
 * @property {string} specialtyId
 * @property {string} title        الدرجة العلمية (مثال: أخصائي قلب)
 * @property {number} rating       من 0 إلى 5
 * @property {number} experienceYears
 * @property {number} consultationFee  رسوم الكشف
 * @property {string} photoUrl
 * @property {string} bio
 */

/**
 * @typedef {Object} TimeSlot
 * @property {string} id
 * @property {string} doctorId
 * @property {string} date         بصيغة ISO (YYYY-MM-DD)
 * @property {string} startTime    بصيغة HH:mm
 * @property {string} endTime      بصيغة HH:mm
 * @property {boolean} available
 */

/**
 * @typedef {Object} Patient
 * @property {string} id
 * @property {string} name
 * @property {string} phone
 * @property {number} [age]
 * @property {string} [bloodType]
 * @property {string} [notes]
 */

/**
 * @typedef {Object} Appointment
 * @property {string} id
 * @property {string} bookingNumber  رقم الحجز
 * @property {string} [appointmentQrReference]  مرجع QR عشوائي وفريد للموعد
 * @property {string} patientId
 * @property {string} patientName
 * @property {string} [patientPhone]
 * @property {string} doctorId
 * @property {string} doctorName
 * @property {string} specialtyId
 * @property {string} date           بصيغة ISO (YYYY-MM-DD)
 * @property {string} time           بصيغة HH:mm
 * @property {string} [notes]
 * @property {'pending'|'confirmed'|'checked_in'|'waiting'|'in_consultation'|'completed'|'cancelled'} status
 * @property {string} createdAt
 * @property {string} [checkedInAt]
 * @property {string} [completedAt]
 */

/** @typedef {{ id: string, name: string, code?: string }} VisitDiagnosis */

/**
 * @typedef {Object} VisitPrescription
 * @property {string} id
 * @property {string} medication
 * @property {string} [dose]
 * @property {string} [frequency]
 * @property {string} [duration]
 * @property {string} [instructions]
 */

/**
 * A consultation record is distinct from its appointment. The unique appointmentId
 * relation is enforced by clinicWorkflow.js.
 * @typedef {Object} Visit
 * @property {string} id
 * @property {string} appointmentId
 * @property {string} patientId
 * @property {string} doctorId
 * @property {string} visitDate
 * @property {VisitDiagnosis[]} diagnoses
 * @property {VisitPrescription[]} prescriptions
 * @property {string} clinicalNotes
 * @property {'draft'|'completed'} status
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {Object} AuthUser
 * @property {string} id
 * @property {string} name
 * @property {'patient'|'reception'|'doctor'} role
 * @property {string} [token]
 * @property {string} [photoUrl] Optional user-provided profile portrait URL.
 */

/**
 * @typedef {Object} AuthSession
 * @property {AuthUser} user
 * @property {number} expiresAt  Unix timestamp (ms)
 */

/**
 * @typedef {Object} Credentials
 * @property {'patient'|'reception'|'doctor'} role
 * @property {string} username
 * @property {string} password
 */

/**
 * @typedef {Object} AppointmentInput
 * @property {string} patientId
 * @property {string} patientName
 * @property {string} [patientPhone]
 * @property {string} doctorId
 * @property {string} doctorName
 * @property {string} specialtyId
 * @property {string} date
 * @property {string} time
 * @property {string} [notes]
 */

export {};
