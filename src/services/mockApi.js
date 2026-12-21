/**
 * In-memory mock data layer.
 *
 * Purpose: let the whole UI be built and demoed without a backend. Every
 * function is async and returns the same shapes the real REST/SQL Server
 * service will return, so swapping later is a drop-in replacement of the
 * function bodies with `apiClient` calls — component code does not change.
 *
 * The application currently uses this mock service in every environment.
 * VITE_USE_MOCK is informational until a real service adapter is implemented.
 */
import { APPOINTMENT_STATUS, APPOINTMENT_STATUS_TRANSITIONS } from '../models/enums.js';
import { generateBookingNumber, generateId } from '../utils/id.js';
import { todayISO } from '../utils/format.js';
import { APPOINTMENT_STATUS_LABELS } from '../utils/labels.js';
import { matchesArabicSearch, normalizeArabicSearch } from '../utils/arabicSearch.js';
import { normalizePhone } from '../utils/phone.js';
import { getRegisteredUsers } from './authService.js';
import { DOCTOR_PROFILE_PHOTOS } from './profileImages.js';
import { storage } from '../utils/storage.js';
import {
  generateUniqueAppointmentQrReference,
  isAppointmentQrReference,
} from '../utils/appointmentQrReference.js';

/** @typedef {import('../models/index.js').Appointment} Appointment */
/** @typedef {import('../models/index.js').Doctor} Doctor */

const LATENCY_MS = 350;
const APPOINTMENT_DATE_RESTRICTED_STATUSES = new Set([
  APPOINTMENT_STATUS.CHECKED_IN,
  APPOINTMENT_STATUS.WAITING,
  APPOINTMENT_STATUS.IN_CONSULTATION,
  APPOINTMENT_STATUS.COMPLETED,
]);
export const ACTIVE_APPOINTMENT_STATUSES = new Set([
  APPOINTMENT_STATUS.PENDING,
  APPOINTMENT_STATUS.CONFIRMED,
  APPOINTMENT_STATUS.CHECKED_IN,
  APPOINTMENT_STATUS.WAITING,
  APPOINTMENT_STATUS.IN_CONSULTATION,
]);

/** @param {number} [ms] */
const delay = (ms = LATENCY_MS) => new Promise((resolve) => setTimeout(resolve, ms));

/** Deep clone so callers can never mutate internal state by accident. */
const clone = (value) => JSON.parse(JSON.stringify(value));

/** @param {string} message */
function fail(message) {
  const error = new Error(message);
  error.name = 'MockApiError';
  return error;
}

/** Patient actors may only read or mutate their own appointments. Staff omit actorPatientId. */
function assertPatientAppointmentAccess(appointment, options) {
  const actorPatientId = options?.actorPatientId;
  if (actorPatientId && appointment.patientId !== actorPatientId) {
    throw fail('غير مصرح بالوصول إلى هذا الموعد.');
  }
}

// ---------------------------------------------------------------------------
// Date helpers (local time — avoids UTC off-by-one on the date field)
// ---------------------------------------------------------------------------

/** @param {Date} date */
function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function today() {
  return todayISO();
}

export function findBookingConflict(records, candidate, excludeId = '') {
  const active = records.filter(
    (appointment) =>
      appointment.id !== excludeId && ACTIVE_APPOINTMENT_STATUSES.has(appointment.status),
  );
  if (
    active.some(
      (appointment) =>
        appointment.patientId === candidate.patientId &&
        appointment.doctorId === candidate.doctorId &&
        appointment.date === candidate.date,
    )
  ) {
    return 'لديك موعد نشط مع هذا الطبيب في نفس اليوم.';
  }
  if (
    active.some(
      (appointment) =>
        appointment.patientId === candidate.patientId &&
        appointment.date === candidate.date &&
        appointment.time === candidate.time,
    )
  ) {
    return 'لديك موعد آخر في نفس الوقت.';
  }
  if (
    active.some(
      (appointment) =>
        appointment.doctorId === candidate.doctorId &&
        appointment.date === candidate.date &&
        appointment.time === candidate.time,
    )
  ) {
    return 'هذا الموعد محجوز بالفعل. الرجاء اختيار وقت آخر.';
  }
  return null;
}

/** @param {Date} date @param {number} days */
function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function isValidCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === Number(value.slice(0, 4)) &&
    date.getMonth() + 1 === Number(value.slice(5, 7)) &&
    date.getDate() === Number(value.slice(8, 10))
  );
}

function isValidTime(value) {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [hours, minutes] = value.split(':').map(Number);
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
}

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------

const specialties = [
  {
    id: 'sp_cardio',
    name: 'القلب والأوعية',
    description: 'تشخيص وعلاج أمراض القلب والشرايين.',
    doctorCount: 2,
  },
  {
    id: 'sp_ortho',
    name: 'العظام',
    description: 'إصابات وجراحات العظام والمفاصل.',
    doctorCount: 2,
  },
  { id: 'sp_peds', name: 'الأطفال', description: 'رعاية صحة الأطفال والمواليد.', doctorCount: 1 },
  {
    id: 'sp_internal',
    name: 'الباطنة',
    description: 'الأمراض الباطنية والفحوصات العامة.',
    doctorCount: 3,
  },
  { id: 'sp_derma', name: 'الجلدية', description: 'أمراض الجلد والشعر والتجميل.', doctorCount: 1 },
  {
    id: 'sp_obgyn',
    name: 'النساء والتوليد',
    description: 'صحة المرأة ومتابعة الحمل.',
    doctorCount: 2,
  },
];

// Local generated portraits for the fictional demo clinicians. The names and
// clinical profiles below are mock data and do not identify the people pictured.
// Keep Avatar's local placeholder fallback in place if an image is unavailable.
const doctors = [
  {
    id: 'dr_1',
    name: 'د. أحمد الشريف',
    gender: 'male',
    specialtyId: 'sp_cardio',
    title: 'استشاري قلب',
    rating: 4.8,
    experienceYears: 18,
    consultationFee: 300,
    photoUrl: DOCTOR_PROFILE_PHOTOS.dr_1,
    bio: 'استشاري أمراض القلب والقسطرة التداخلية.',
  },
  {
    id: 'dr_2',
    name: 'د. منى العتيبي',
    gender: 'female',
    specialtyId: 'sp_cardio',
    title: 'أخصائية قلب',
    rating: 4.6,
    experienceYears: 11,
    consultationFee: 250,
    photoUrl: DOCTOR_PROFILE_PHOTOS.dr_2,
    bio: 'متخصصة في فحص القلب بالأشعة.',
  },
  {
    id: 'dr_3',
    name: 'د. خالد المصري',
    gender: 'male',
    specialtyId: 'sp_ortho',
    title: 'استشاري عظام',
    rating: 4.7,
    experienceYears: 15,
    consultationFee: 280,
    photoUrl: DOCTOR_PROFILE_PHOTOS.dr_3,
    bio: 'جراحات المفاصل واستبدال الركبة.',
  },
  {
    id: 'dr_4',
    name: 'د. ليلى حسن',
    gender: 'female',
    specialtyId: 'sp_ortho',
    title: 'أخصائية عظام',
    rating: 4.4,
    experienceYears: 9,
    consultationFee: 220,
    photoUrl: DOCTOR_PROFILE_PHOTOS.dr_4,
    bio: 'إصابات الرياضة وإعادة التأهيل.',
  },
  {
    id: 'dr_5',
    name: 'د. سامي عبد الله',
    gender: 'male',
    specialtyId: 'sp_peds',
    title: 'استشاري أطفال',
    rating: 4.9,
    experienceYears: 20,
    consultationFee: 260,
    photoUrl: DOCTOR_PROFILE_PHOTOS.dr_5,
    bio: 'طب الأطفال وحديثي الولادة.',
  },
  {
    id: 'dr_6',
    name: 'د. هدى القحطاني',
    gender: 'female',
    specialtyId: 'sp_internal',
    title: 'أخصائية باطنة',
    rating: 4.5,
    experienceYears: 12,
    consultationFee: 200,
    photoUrl: DOCTOR_PROFILE_PHOTOS.dr_6,
    bio: 'الأمراض الباطنية والسكري.',
  },
  {
    id: 'dr_7',
    name: 'د. يوسف النجار',
    gender: 'male',
    specialtyId: 'sp_internal',
    title: 'استشاري باطنة',
    rating: 4.6,
    experienceYears: 17,
    consultationFee: 240,
    photoUrl: DOCTOR_PROFILE_PHOTOS.dr_7,
    bio: 'أمراض الجهاز الهضمي والكبد.',
  },
  {
    id: 'dr_8',
    name: 'د. ريم الشمري',
    gender: 'female',
    specialtyId: 'sp_derma',
    title: 'أخصائية جلدية',
    rating: 4.3,
    experienceYears: 8,
    consultationFee: 210,
    photoUrl: DOCTOR_PROFILE_PHOTOS.dr_8,
    bio: 'أمراض الجلد والعلاج بالليزر.',
  },
  {
    id: 'dr_9',
    name: 'د. نورة الدوسري',
    gender: 'female',
    specialtyId: 'sp_obgyn',
    title: 'استشارية نساء وتوليد',
    rating: 4.7,
    experienceYears: 14,
    consultationFee: 270,
    photoUrl: DOCTOR_PROFILE_PHOTOS.dr_9,
    bio: 'متابعة الحمل والولادة.',
  },
  {
    id: 'dr_10',
    name: 'د. عادل رمضان',
    gender: 'male',
    specialtyId: 'sp_obgyn',
    title: 'أخصائي نساء وتوليد',
    rating: 4.2,
    experienceYears: 10,
    consultationFee: 230,
    photoUrl: DOCTOR_PROFILE_PHOTOS.dr_10,
    bio: 'علاج العقم وأطفال الأنابيب.',
  },
];

const patients = [
  {
    id: 'pt_1',
    name: 'محمد إبراهيم',
    phone: '01012345678',
    age: 34,
    bloodType: 'O+',
    notes: 'حساسية من البنسلين.',
  },
  {
    id: 'pt_2',
    name: 'فاطمة الزهراء',
    phone: '01123456789',
    age: 28,
    bloodType: 'A+',
    notes: '',
  },
  {
    id: 'pt_3',
    name: 'عمر السيد',
    phone: '01234567890',
    age: 52,
    bloodType: 'B+',
    notes: 'ارتفاع ضغط الدم.',
  },
  {
    id: 'pt_4',
    name: 'سارة محمود',
    phone: '01545678901',
    age: 41,
    bloodType: 'AB+',
    notes: '',
  },
];

const DOCTOR_TIMES = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '16:00',
  '16:30',
  '17:00',
];

/** @returns {import('../models/index.js').TimeSlot[]} */
function buildSlots() {
  const slots = [];
  const base = new Date();
  doctors.forEach((doctor, doctorIndex) => {
    for (let day = 0; day < 60; day += 1) {
      const date = toISODate(addDays(base, day));
      DOCTOR_TIMES.forEach((time, timeIndex) => {
        // Deterministic-ish availability so the demo is stable across reloads.
        const available = (doctorIndex + day + timeIndex) % 4 !== 0;
        slots.push({
          id: `slot_${doctor.id}_${date}_${time.replace(':', '')}`,
          doctorId: doctor.id,
          date,
          startTime: time,
          endTime: DOCTOR_TIMES[timeIndex + 1] ?? '17:30',
          available,
        });
      });
    }
  });
  return slots;
}

let slots = buildSlots();

const SEEDED_APPOINTMENTS = [
  {
    id: 'ap_1',
    bookingNumber: 'BK-DEMO01',
    patientId: 'pt_1',
    patientName: 'محمد إبراهيم',
    doctorId: 'dr_1',
    doctorName: 'د. أحمد الشريف',
    specialtyId: 'sp_cardio',
    date: today(),
    time: '09:00',
    status: APPOINTMENT_STATUS.PENDING,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'ap_2',
    bookingNumber: 'BK-DEMO02',
    patientId: 'pt_3',
    patientName: 'عمر السيد',
    doctorId: 'dr_3',
    doctorName: 'د. خالد المصري',
    specialtyId: 'sp_ortho',
    date: today(),
    time: '10:30',
    status: APPOINTMENT_STATUS.COMPLETED,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'ap_3',
    bookingNumber: 'BK-DEMO03',
    patientId: 'pt_2',
    patientName: 'فاطمة الزهراء',
    doctorId: 'dr_5',
    doctorName: 'د. سامي عبد الله',
    specialtyId: 'sp_peds',
    date: today(),
    time: '16:00',
    status: APPOINTMENT_STATUS.CANCELLED,
    createdAt: new Date().toISOString(),
  },
];

export const APPOINTMENTS_STORAGE_KEY = 'shifaa.clinic.appointments';
let appointments = null;
let walkInPatients = null;
let appointmentStoreError = null;
const appointmentSubscribers = new Set();

function invalidAppointmentStore(message = 'بيانات المواعيد المحفوظة غير صالحة.') {
  return fail(`${message} لم يتم استبدال البيانات المحفوظة.`);
}

function normalizeAppointments(records) {
  if (!Array.isArray(records)) throw invalidAppointmentStore();
  const ids = new Set();
  const bookingNumbers = new Set();
  const qrReferences = new Set();
  const statuses = new Set(Object.values(APPOINTMENT_STATUS));
  return records.map((record) => {
    if (
      !record ||
      typeof record !== 'object' ||
      typeof record.id !== 'string' ||
      !record.id.trim() ||
      typeof record.bookingNumber !== 'string' ||
      !record.bookingNumber.trim() ||
      typeof record.patientId !== 'string' ||
      !record.patientId.trim() ||
      typeof record.doctorId !== 'string' ||
      !record.doctorId.trim() ||
      !isValidCalendarDate(record.date) ||
      !isValidTime(record.time) ||
      !statuses.has(record.status) ||
      ids.has(record.id) ||
      bookingNumbers.has(record.bookingNumber) ||
      (record.appointmentQrReference != null &&
        record.appointmentQrReference !== '' &&
        (!isAppointmentQrReference(record.appointmentQrReference) ||
          qrReferences.has(record.appointmentQrReference)))
    ) {
      throw invalidAppointmentStore();
    }
    ids.add(record.id);
    bookingNumbers.add(record.bookingNumber);
    if (record.appointmentQrReference) qrReferences.add(record.appointmentQrReference);
    return {
      ...record,
      patientName: String(record.patientName ?? ''),
      patientPhone: String(record.patientPhone ?? ''),
      doctorName: String(record.doctorName ?? ''),
      specialtyId: String(record.specialtyId ?? ''),
      notes: String(record.notes ?? ''),
      createdAt: String(record.createdAt ?? ''),
    };
  });
}

function migrateAppointmentQrReferences(records) {
  const reserved = new Set(records.map((record) => record.appointmentQrReference).filter(Boolean));
  let changed = false;
  const migrated = records.map((record) => {
    if (record.appointmentQrReference) return record;
    let appointmentQrReference;
    try {
      appointmentQrReference = generateUniqueAppointmentQrReference(reserved);
    } catch (error) {
      throw invalidAppointmentStore(error.message || 'تعذّر إنشاء معرّف QR آمن للموعد.');
    }
    reserved.add(appointmentQrReference);
    changed = true;
    return { ...record, appointmentQrReference };
  });
  return { appointments: migrated, changed };
}

function normalizeWalkInPatients(records) {
  if (!Array.isArray(records)) throw invalidAppointmentStore();
  const ids = new Set();
  return records.map((record) => {
    if (
      !record ||
      typeof record !== 'object' ||
      typeof record.id !== 'string' ||
      !record.id.trim() ||
      typeof record.name !== 'string' ||
      typeof record.phone !== 'string' ||
      ids.has(record.id)
    ) {
      throw invalidAppointmentStore();
    }
    ids.add(record.id);
    return { ...record, notes: String(record.notes ?? '') };
  });
}

function persistAppointmentSnapshot(nextAppointments, nextWalkInPatients = walkInPatients ?? []) {
  let serialized;
  try {
    serialized = JSON.stringify({
      version: 1,
      appointments: nextAppointments,
      walkInPatients: nextWalkInPatients,
    });
  } catch {
    throw fail('تعذّر تجهيز بيانات المواعيد للحفظ.');
  }
  if (!storage.set(APPOINTMENTS_STORAGE_KEY, serialized)) {
    throw fail('تعذّر حفظ المواعيد في التخزين المحلي. تحقق من إعدادات المتصفح أو مساحة التخزين.');
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('shifaa:appointments-change'));
  }
}

function handleExternalAppointmentChange(event) {
  if (event.key !== APPOINTMENTS_STORAGE_KEY) return;
  appointments = null;
  walkInPatients = null;
  appointmentStoreError = null;
  slots = buildSlots();
  appointmentSubscribers.forEach((listener) => listener());
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('shifaa:appointments-change'));
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', handleExternalAppointmentChange);
}

function restoreSlotReservations(records) {
  records.forEach((appointment) => {
    if (!isActiveForSlot(appointment)) return;
    const slot = slots.find(
      (item) =>
        item.doctorId === appointment.doctorId &&
        item.date === appointment.date &&
        item.startTime === appointment.time,
    );
    if (slot) slot.available = false;
  });
}

function ensureAppointmentStore() {
  if (appointmentStoreError) throw appointmentStoreError;
  if (appointments !== null) {
    if (storage.get(APPOINTMENTS_STORAGE_KEY) === null) {
      appointments = null;
      walkInPatients = null;
      slots = buildSlots();
    } else {
      return appointments;
    }
  }

  try {
    const raw = storage.get(APPOINTMENTS_STORAGE_KEY);
    let storedAppointments;
    let storedWalkInPatients;
    if (raw === null) {
      storedAppointments = SEEDED_APPOINTMENTS;
      storedWalkInPatients = [];
    } else {
      let stored;
      try {
        stored = JSON.parse(raw);
      } catch {
        throw invalidAppointmentStore('تعذّر قراءة بيانات المواعيد المحفوظة.');
      }
      if (
        !Array.isArray(stored) &&
        (!stored || typeof stored !== 'object' || (stored.version != null && stored.version !== 1))
      ) {
        throw invalidAppointmentStore('إصدار بيانات المواعيد المحفوظة غير مدعوم.');
      }
      // Accept an array written by an earlier demo build as a safe legacy shape.
      storedAppointments = Array.isArray(stored) ? stored : stored?.appointments;
      storedWalkInPatients = Array.isArray(stored)
        ? []
        : normalizeWalkInPatients(stored?.walkInPatients ?? []);
    }
    const normalized = normalizeAppointments(storedAppointments);
    const migration = migrateAppointmentQrReferences(normalized);
    if (raw === null || migration.changed) {
      persistAppointmentSnapshot(migration.appointments, storedWalkInPatients);
    }
    appointments = migration.appointments;
    walkInPatients = storedWalkInPatients;
    restoreSlotReservations(appointments);
    return appointments;
  } catch (error) {
    appointmentStoreError = error;
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** @param {string} value @param {string} query */
const matches = (value, query) =>
  String(value ?? '')
    .toLowerCase()
    .includes(query);

/** @param {string} id */
const isActiveForSlot = (appointment) => ACTIVE_APPOINTMENT_STATUSES.has(appointment.status);
const findDoctorSlot = (doctorId, date, time) =>
  slots.find((slot) => slot.doctorId === doctorId && slot.date === date && slot.startTime === time);

// ---------------------------------------------------------------------------
// Catalog (specialties + doctors)
// ---------------------------------------------------------------------------

export const catalogApi = {
  /**
   * @param {{ search?: string }} [filters]
   * @returns {Promise<import('../models/index.js').Specialty[]>}
   */
  async listSpecialties({ search = '' } = {}) {
    await delay();
    const withDoctorCount = (specialty) => ({
      ...specialty,
      doctorCount: doctors.filter((doctor) => doctor.specialtyId === specialty.id).length,
    });
    const query = normalizeArabicSearch(search);
    const result = query
      ? specialties.filter(
          (s) => matchesArabicSearch(s.name, query) || matchesArabicSearch(s.description, query),
        )
      : specialties;
    return clone(result.map(withDoctorCount));
  },

  /** @param {string} id */
  async getSpecialtyById(id) {
    await delay(150);
    const found = specialties.find((s) => s.id === id);
    if (!found) throw fail('التخصص غير موجود.');
    return clone({
      ...found,
      doctorCount: doctors.filter((doctor) => doctor.specialtyId === found.id).length,
    });
  },

  /**
   * @param {{ specialtyId?: string, search?: string }} [filters]
   * @returns {Promise<Doctor[]>}
   */
  async listDoctors({ specialtyId, search = '' } = {}) {
    await delay();
    const query = normalizeArabicSearch(search);
    const result = doctors.filter((doctor) => {
      const specialtyOk = !specialtyId || doctor.specialtyId === specialtyId;
      const searchOk =
        !query ||
        matchesArabicSearch(doctor.name, query) ||
        matchesArabicSearch(doctor.title, query);
      return specialtyOk && searchOk;
    });
    return clone(result);
  },

  /** @param {string} id */
  async getDoctorById(id) {
    await delay(150);
    const found = doctors.find((d) => d.id === id);
    if (!found) throw fail('الطبيب غير موجود.');
    return clone(found);
  },

  /**
   * Available slots for a doctor over the next N days, grouped by date.
   * @param {string} doctorId
   * @param {{ days?: number }} [options]
   * @returns {Promise<import('../models/index.js').TimeSlot[]>}
   */
  async listDoctorAvailability(doctorId, { days = 7 } = {}) {
    ensureAppointmentStore();
    await delay();
    const limitDate = toISODate(addDays(new Date(), days));
    const result = slots.filter(
      (slot) => slot.doctorId === doctorId && slot.date <= limitDate && slot.available,
    );
    return clone(result);
  },
};

// ---------------------------------------------------------------------------
// Appointments
// ---------------------------------------------------------------------------

export const appointmentsApi = {
  subscribe(listener) {
    appointmentSubscribers.add(listener);
    return () => appointmentSubscribers.delete(listener);
  },

  refresh() {
    appointments = null;
    walkInPatients = null;
    appointmentStoreError = null;
    slots = buildSlots();
    return ensureAppointmentStore();
  },

  /**
   * @param {{ date?: string, status?: string, search?: string, doctorId?: string, patientId?: string }} [filters]
   * @returns {Promise<Appointment[]>}
   */
  async list({ date, status, search = '', doctorId, patientId } = {}) {
    ensureAppointmentStore();
    await delay();
    const query = String(search).trim().toLowerCase();
    const result = appointments.filter((appointment) => {
      const dateOk = !date || appointment.date === date;
      const statusOk = !status || appointment.status === status;
      const doctorOk = !doctorId || appointment.doctorId === doctorId;
      const patientOk = !patientId || appointment.patientId === patientId;
      const searchOk =
        !query ||
        matches(appointment.patientName, query) ||
        matches(appointment.bookingNumber, query) ||
        matches(appointment.patientPhone, query);
      return dateOk && statusOk && doctorOk && patientOk && searchOk;
    });
    return clone(result);
  },

  async findPatientsByPhone(phone) {
    ensureAppointmentStore();
    await delay(100);
    return clone(findPatientsByPhone(phone));
  },

  /** @param {string} id @param {{ actorPatientId?: string }} [options] */
  async getById(id, options) {
    ensureAppointmentStore();
    await delay(150);
    const found = appointments.find((a) => a.id === id);
    if (!found) throw fail('الموعد غير موجود.');
    assertPatientAppointmentAccess(found, options);
    return clone(found);
  },

  /** Look up one appointment by its opaque Appointment QR reference. */
  async getByQrReference(reference) {
    ensureAppointmentStore();
    await delay(150);
    if (!isAppointmentQrReference(reference)) throw fail('معرّف QR للموعد غير صالح.');
    const matchesForReference = appointments.filter(
      (appointment) => appointment.appointmentQrReference === reference,
    );
    if (matchesForReference.length === 0) throw fail('لم يتم العثور على موعد بهذا المعرّف.');
    if (matchesForReference.length !== 1) {
      throw fail('معرّف QR مرتبط بأكثر من موعد. يرجى مراجعة بيانات المواعيد المحفوظة.');
    }
    const appointmentSummary = { ...matchesForReference[0] };
    delete appointmentSummary.patientPhone;
    delete appointmentSummary.notes;
    return clone(appointmentSummary);
  },

  /**
   * Create an appointment. Rejects past dates and double bookings on the same
   * doctor/date/time, and flips the matching slot to unavailable.
   * @param {import('../models/index.js').AppointmentInput} input
   * @returns {Promise<Appointment>}
   */
  async create(input) {
    ensureAppointmentStore();
    await delay();
    if (!input || typeof input !== 'object') throw fail('بيانات الحجز غير صالحة.');
    const { doctorId, date, time } = input;

    if (
      typeof doctorId !== 'string' ||
      !doctorId.trim() ||
      typeof input.patientId !== 'string' ||
      !input.patientId.trim() ||
      typeof input.patientName !== 'string' ||
      !input.patientName.trim() ||
      !isValidCalendarDate(date) ||
      !isValidTime(time)
    ) {
      throw fail('بيانات الحجز غير مكتملة أو غير صالحة.');
    }

    if (date < today()) throw fail('لا يمكن الحجز في تاريخ ماضٍ.');

    const doctor = doctors.find((d) => d.id === doctorId);
    if (!doctor) throw fail('الطبيب غير موجود.');

    let patientId = input.patientId;
    let walkInPatient = null;
    if (patientId === 'walkin' || patientId === 'guest') {
      if (input.createNewPatient) {
        walkInPatient = createWalkInPatient(input.patientName, input.patientPhone);
      } else {
        const matches = findPatientsByPhone(input.patientPhone);
        if (matches.length > 1) {
          const error = fail('يوجد أكثر من مريض بهذا الرقم، اختر المريض.');
          error.code = 'AMBIGUOUS_PATIENT_PHONE';
          error.matches = clone(matches);
          throw error;
        }
        if (matches.length === 1) patientId = matches[0].id;
        else walkInPatient = createWalkInPatient(input.patientName, input.patientPhone);
      }
      if (walkInPatient) patientId = walkInPatient.id;
    }

    const conflictMessage = findBookingConflict(appointments, {
      patientId,
      doctorId,
      date,
      time,
    });
    if (conflictMessage) throw fail(conflictMessage);

    const slot = findDoctorSlot(doctorId, date, time);
    if (!slot) throw fail('هذا الوقت ليس ضمن جدول الطبيب المتاح للحجز.');
    if (!slot.available) throw fail('هذا الوقت غير متاح للحجز.');

    let id = generateId('ap');
    while (appointments.some((existing) => existing.id === id)) id = generateId('ap');
    let bookingNumber = generateBookingNumber();
    while (appointments.some((existing) => existing.bookingNumber === bookingNumber)) {
      bookingNumber = generateBookingNumber();
    }
    let appointmentQrReference;
    try {
      appointmentQrReference = generateUniqueAppointmentQrReference(
        new Set(appointments.map((existing) => existing.appointmentQrReference)),
      );
    } catch (error) {
      throw fail(error.message || 'تعذّر إنشاء معرّف QR آمن للموعد.');
    }
    const appointment = {
      id,
      bookingNumber,
      appointmentQrReference,
      patientId,
      patientName: input.patientName,
      patientPhone: input.patientPhone ?? '',
      doctorId,
      doctorName: doctor?.name ?? input.doctorName ?? '',
      specialtyId: input.specialtyId ?? doctor?.specialtyId ?? '',
      date,
      time,
      notes: input.notes ?? '',
      status: APPOINTMENT_STATUS.PENDING,
      createdAt: new Date().toISOString(),
    };

    const nextAppointments = [appointment, ...appointments];
    const nextWalkInPatients = walkInPatient
      ? [...(walkInPatients ?? []), walkInPatient]
      : walkInPatients;
    persistAppointmentSnapshot(nextAppointments, nextWalkInPatients);
    appointments = nextAppointments;
    walkInPatients = nextWalkInPatients;
    if (slot) slot.available = false;
    return clone(appointment);
  },

  /**
   * Update an appointment. When the schedule (date/time) changes it behaves like
   * a re-booking: rejects past dates, double bookings and unavailable slots, and
   * moves the slot reservation from the old time to the new one.
   * @param {string} id
   * @param {Partial<Appointment>} patch
   * @param {{ actorPatientId?: string }} [options]
   * @returns {Promise<Appointment>}
   */
  async update(id, patch, options) {
    if (patch.status === APPOINTMENT_STATUS.CANCELLED) return appointmentsApi.cancel(id, options);
    ensureAppointmentStore();
    await delay();
    const index = appointments.findIndex((a) => a.id === id);
    if (index === -1) throw fail('الموعد غير موجود.');

    const current = appointments[index];
    assertPatientAppointmentAccess(current, options);
    if (
      patch.status !== current.status &&
      APPOINTMENT_DATE_RESTRICTED_STATUSES.has(patch.status) &&
      current.date !== today()
    ) {
      throw fail(
        'لا يمكن تسجيل الوصول أو الانتظار أو بدء الكشف أو إكمال الموعد إلا في تاريخه المسجل.',
      );
    }
    if (patch.doctorId && patch.doctorId !== current.doctorId) {
      throw fail('يرجى استخدام خدمة إعادة تعيين الطبيب لتغيير الطبيب المسؤول.');
    }
    const nextDate = patch.date ?? current.date;
    const nextTime = patch.time ?? current.time;
    const scheduleChanged = nextDate !== current.date || nextTime !== current.time;
    let nextSlot = null;

    if (patch.status && patch.status !== current.status) {
      const allowed = APPOINTMENT_STATUS_TRANSITIONS[current.status] ?? [];
      if (!allowed.includes(patch.status)) {
        const fromLabel = APPOINTMENT_STATUS_LABELS[current.status] ?? current.status;
        const toLabel = APPOINTMENT_STATUS_LABELS[patch.status] ?? patch.status;
        throw fail(`لا يمكن نقل حالة الموعد من ${fromLabel} إلى ${toLabel}.`);
      }
    }

    if (scheduleChanged) {
      if (current.status !== APPOINTMENT_STATUS.PENDING) {
        throw fail('لا يمكن تعديل موعد غير معلّق.');
      }
      if (!isValidCalendarDate(nextDate) || !isValidTime(nextTime)) {
        throw fail('التاريخ أو الوقت المطلوب غير صالح.');
      }
      if (nextDate < today()) throw fail('لا يمكن الحجز في تاريخ ماضٍ.');

      const conflictMessage = findBookingConflict(
        appointments,
        { ...current, date: nextDate, time: nextTime },
        id,
      );
      if (conflictMessage) throw fail(conflictMessage);

      nextSlot = findDoctorSlot(current.doctorId, nextDate, nextTime);
      if (!nextSlot) throw fail('هذا الوقت ليس ضمن جدول الطبيب المتاح للحجز.');
      if (!nextSlot.available) throw fail('هذا الوقت غير متاح للحجز.');
    }

    const updated = {
      ...current,
      ...patch,
      id,
      appointmentQrReference: current.appointmentQrReference,
      date: nextDate,
      time: nextTime,
      ...(patch.status === APPOINTMENT_STATUS.CHECKED_IN
        ? { checkedInAt: current.checkedInAt ?? new Date().toISOString() }
        : {}),
      ...(patch.status === APPOINTMENT_STATUS.COMPLETED
        ? { completedAt: new Date().toISOString() }
        : {}),
    };
    const nextAppointments = [...appointments];
    nextAppointments[index] = updated;
    persistAppointmentSnapshot(nextAppointments);
    appointments = nextAppointments;
    if (scheduleChanged) {
      const previousSlot = slots.find(
        (s) =>
          s.doctorId === current.doctorId &&
          s.date === current.date &&
          s.startTime === current.time,
      );
      if (previousSlot) previousSlot.available = true;
      if (nextSlot) nextSlot.available = false;
    }
    return clone(updated);
  },

  /** Reassign an appointment while keeping the doctor's slot reservations consistent. */
  async reassignDoctor(id, doctorId) {
    ensureAppointmentStore();
    await delay();
    const index = appointments.findIndex((appointment) => appointment.id === id);
    if (index < 0) throw fail('الموعد غير موجود.');
    const current = appointments[index];
    if (current.doctorId === doctorId) return clone(current);
    if (
      ![
        APPOINTMENT_STATUS.PENDING,
        APPOINTMENT_STATUS.CONFIRMED,
        APPOINTMENT_STATUS.CHECKED_IN,
        APPOINTMENT_STATUS.WAITING,
      ].includes(current.status)
    ) {
      throw fail('لا يمكن تغيير الطبيب بعد بدء الكشف أو إغلاق الموعد.');
    }
    const doctor = doctors.find((item) => item.id === doctorId);
    if (!doctor) throw fail('الطبيب غير موجود.');
    const conflictMessage = findBookingConflict(
      appointments,
      {
        patientId: current.patientId,
        doctorId,
        date: current.date,
        time: current.time,
      },
      id,
    );
    if (conflictMessage) throw fail(conflictMessage);

    const nextSlot = slots.find(
      (slot) =>
        slot.doctorId === doctorId && slot.date === current.date && slot.startTime === current.time,
    );
    if (!nextSlot || !nextSlot.available) throw fail('موعد الطبيب الجديد غير متاح في هذا الوقت.');

    const previousSlot = slots.find(
      (slot) =>
        slot.doctorId === current.doctorId &&
        slot.date === current.date &&
        slot.startTime === current.time,
    );
    const reassigned = {
      ...current,
      doctorId: doctor.id,
      doctorName: doctor.name,
      specialtyId: doctor.specialtyId,
    };
    const nextAppointments = [...appointments];
    nextAppointments[index] = reassigned;
    persistAppointmentSnapshot(nextAppointments);
    appointments = nextAppointments;
    if (previousSlot) previousSlot.available = true;
    if (nextSlot) nextSlot.available = false;
    return clone(reassigned);
  },

  /**
   * Cancel an appointment and release its slot.
   * @param {string} id
   * @param {{ actorPatientId?: string }} [options]
   * @returns {Promise<Appointment>}
   */
  async cancel(id, options) {
    ensureAppointmentStore();
    await delay();
    const index = appointments.findIndex((a) => a.id === id);
    if (index === -1) throw fail('الموعد غير موجود.');
    assertPatientAppointmentAccess(appointments[index], options);
    if (appointments[index].status === APPOINTMENT_STATUS.CANCELLED) {
      throw fail('الموعد ملغى بالفعل.');
    }
    const allowed = APPOINTMENT_STATUS_TRANSITIONS[appointments[index].status] ?? [];
    if (!allowed.includes(APPOINTMENT_STATUS.CANCELLED)) {
      throw fail('لا يمكن إلغاء هذا الموعد بعد بدء الكشف أو إغلاقه.');
    }
    const cancelled = { ...appointments[index], status: APPOINTMENT_STATUS.CANCELLED };
    const nextAppointments = [...appointments];
    nextAppointments[index] = cancelled;
    persistAppointmentSnapshot(nextAppointments);
    appointments = nextAppointments;
    const slot = slots.find(
      (s) =>
        s.doctorId === cancelled.doctorId &&
        s.date === cancelled.date &&
        s.startTime === cancelled.time,
    );
    if (slot) slot.available = true;
    return clone(cancelled);
  },
};

// ---------------------------------------------------------------------------
// Patients
// ---------------------------------------------------------------------------

function createWalkInPatient(name, phone) {
  const id = generateId('pt');
  const patient = {
    id,
    name: String(name ?? '').trim(),
    phone: String(phone ?? '').trim(),
    notes: '',
  };
  return patient;
}

function allPatients() {
  ensureAppointmentStore();
  const registeredPatients = getRegisteredUsers().map((account) => {
    return {
      id: account.id,
      name: account.name,
      phone: account.phone ?? '',
      age: undefined,
      notes: '',
    };
  });
  return [...patients, ...(walkInPatients ?? []), ...registeredPatients];
}

export function findPatientsByPhone(phone, records = allPatients()) {
  const normalized = normalizePhone(phone);
  if (!normalized) return [];
  const unique = new Map();
  records.forEach((patient) => {
    if (normalizePhone(patient.phone) === normalized && !unique.has(patient.id)) {
      unique.set(patient.id, patient);
    }
  });
  return [...unique.values()];
}

export const patientsApi = {
  /** @param {string} id @returns {Promise<import('../models/index.js').Patient>} */
  async getById(id) {
    await delay(150);
    const found = allPatients().find((patient) => patient.id === id);
    if (!found) throw fail('الملف الطبي غير موجود.');
    return clone(found);
  },

  /** @param {{ search?: string }} [filters] */
  async list({ search = '' } = {}) {
    await delay(150);
    const query = String(search).trim().toLowerCase();
    const result = allPatients().filter(
      (patient) => !query || matches(patient.name, query) || matches(patient.phone, query),
    );
    return clone(result);
  },
};

/** Exposed so UI/debug tooling can show the configured (not selected) data source. */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
