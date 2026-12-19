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
import { APPOINTMENT_STATUS, ROLES } from '../models/enums.js';
import { generateBookingNumber, generateId } from '../utils/id.js';

/** @typedef {import('../models/index.js').Appointment} Appointment */
/** @typedef {import('../models/index.js').Doctor} Doctor */

const LATENCY_MS = 350;
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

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
  return toISODate(new Date());
}

/** @param {Date} date @param {number} days */
function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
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

// photoUrl points at a local asset path; real images are added in a later phase.
// UIs must render a fallback (e.g. initials) when the asset is missing.
const doctors = [
  {
    id: 'dr_1',
    name: 'د. أحمد الشريف',
    specialtyId: 'sp_cardio',
    title: 'استشاري قلب',
    rating: 4.8,
    experienceYears: 18,
    consultationFee: 300,
    photoUrl: '',
    bio: 'استشاري أمراض القلب والقسطرة التداخلية.',
  },
  {
    id: 'dr_2',
    name: 'د. منى العتيبي',
    specialtyId: 'sp_cardio',
    title: 'أخصائية قلب',
    rating: 4.6,
    experienceYears: 11,
    consultationFee: 250,
    photoUrl: '',
    bio: 'متخصصة في فحص القلب بالأشعة.',
  },
  {
    id: 'dr_3',
    name: 'د. خالد المصري',
    specialtyId: 'sp_ortho',
    title: 'استشاري عظام',
    rating: 4.7,
    experienceYears: 15,
    consultationFee: 280,
    photoUrl: '',
    bio: 'جراحات المفاصل واستبدال الركبة.',
  },
  {
    id: 'dr_4',
    name: 'د. ليلى حسن',
    specialtyId: 'sp_ortho',
    title: 'أخصائية عظام',
    rating: 4.4,
    experienceYears: 9,
    consultationFee: 220,
    photoUrl: '',
    bio: 'إصابات الرياضة وإعادة التأهيل.',
  },
  {
    id: 'dr_5',
    name: 'د. سامي عبد الله',
    specialtyId: 'sp_peds',
    title: 'استشاري أطفال',
    rating: 4.9,
    experienceYears: 20,
    consultationFee: 260,
    photoUrl: '',
    bio: 'طب الأطفال وحديثي الولادة.',
  },
  {
    id: 'dr_6',
    name: 'د. هدى القحطاني',
    specialtyId: 'sp_internal',
    title: 'أخصائية باطنة',
    rating: 4.5,
    experienceYears: 12,
    consultationFee: 200,
    photoUrl: '',
    bio: 'الأمراض الباطنية والسكري.',
  },
  {
    id: 'dr_7',
    name: 'د. يوسف النجار',
    specialtyId: 'sp_internal',
    title: 'استشاري باطنة',
    rating: 4.6,
    experienceYears: 17,
    consultationFee: 240,
    photoUrl: '',
    bio: 'أمراض الجهاز الهضمي والكبد.',
  },
  {
    id: 'dr_8',
    name: 'د. ريم الشمري',
    specialtyId: 'sp_derma',
    title: 'أخصائية جلدية',
    rating: 4.3,
    experienceYears: 8,
    consultationFee: 210,
    photoUrl: '',
    bio: 'أمراض الجلد والعلاج بالليزر.',
  },
  {
    id: 'dr_9',
    name: 'د. نورة الدوسري',
    specialtyId: 'sp_obgyn',
    title: 'استشارية نساء وتوليد',
    rating: 4.7,
    experienceYears: 14,
    consultationFee: 270,
    photoUrl: '',
    bio: 'متابعة الحمل والولادة.',
  },
  {
    id: 'dr_10',
    name: 'د. عادل رمضان',
    specialtyId: 'sp_obgyn',
    title: 'أخصائي نساء وتوليد',
    rating: 4.2,
    experienceYears: 10,
    consultationFee: 230,
    photoUrl: '',
    bio: 'علاج العقم وأطفال الأنابيب.',
  },
];

const patients = [
  {
    id: 'pt_1',
    name: 'محمد إبراهيم',
    phone: '0512345678',
    age: 34,
    bloodType: 'O+',
    notes: 'حساسية من البنسلين.',
  },
  { id: 'pt_2', name: 'فاطمة الزهراء', phone: '0523456789', age: 28, bloodType: 'A+', notes: '' },
  {
    id: 'pt_3',
    name: 'عمر السيد',
    phone: '0534567890',
    age: 52,
    bloodType: 'B+',
    notes: 'ارتفاع ضغط الدم.',
  },
  { id: 'pt_4', name: 'سارة محمود', phone: '0545678901', age: 41, bloodType: 'AB+', notes: '' },
];

/**
 * Demo credentials. Usernames are matched case-insensitively.
 * The patient/doctor ids intentionally reuse the domain record ids (pt_1 /
 * dr_1) so screens can filter appointments by the logged-in user's id.
 */
const demoUsers = [
  {
    id: 'pt_1',
    name: 'محمد إبراهيم',
    role: ROLES.PATIENT,
    username: 'patient',
    password: 'patient123',
  },
  {
    id: 'u_reception_1',
    name: 'موظف الاستقبال',
    role: ROLES.RECEPTION,
    username: 'reception',
    password: 'reception123',
  },
  {
    id: 'dr_1',
    name: 'د. أحمد الشريف',
    role: ROLES.DOCTOR,
    username: 'doctor',
    password: 'doctor123',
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
    for (let day = 0; day <= 6; day += 1) {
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

let appointments = [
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

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** @param {string} value @param {string} query */
const matches = (value, query) =>
  String(value ?? '')
    .toLowerCase()
    .includes(query);

/** @param {string} id */
const isActiveForSlot = (appointment) => appointment.status !== APPOINTMENT_STATUS.CANCELLED;

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const authApi = {
  /**
   * Demo login. Validates against seeded users, case-insensitively.
   * @param {import('../models/index.js').Credentials} credentials
   * @returns {Promise<import('../models/index.js').AuthSession>}
   */
  async login({ role, username, password }) {
    await delay();
    const normalized = String(username ?? '')
      .trim()
      .toLowerCase();
    const user = demoUsers.find(
      (candidate) => candidate.role === role && candidate.username.toLowerCase() === normalized,
    );

    if (!user || user.password !== password) {
      throw fail('اسم المستخدم أو كلمة المرور غير صحيحة.');
    }

    return {
      user: { id: user.id, name: user.name, role: user.role, token: generateId('token') },
      expiresAt: Date.now() + SESSION_TTL_MS,
    };
  },
};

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
    const query = String(search).trim().toLowerCase();
    const result = query
      ? specialties.filter((s) => matches(s.name, query) || matches(s.description, query))
      : specialties;
    return clone(result);
  },

  /** @param {string} id */
  async getSpecialtyById(id) {
    await delay(150);
    const found = specialties.find((s) => s.id === id);
    if (!found) throw fail('التخصص غير موجود.');
    return clone(found);
  },

  /**
   * @param {{ specialtyId?: string, search?: string }} [filters]
   * @returns {Promise<Doctor[]>}
   */
  async listDoctors({ specialtyId, search = '' } = {}) {
    await delay();
    const query = String(search).trim().toLowerCase();
    const result = doctors.filter((doctor) => {
      const specialtyOk = !specialtyId || doctor.specialtyId === specialtyId;
      const searchOk = !query || matches(doctor.name, query) || matches(doctor.title, query);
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
  /**
   * @param {{ date?: string, status?: string, search?: string, doctorId?: string, patientId?: string }} [filters]
   * @returns {Promise<Appointment[]>}
   */
  async list({ date, status, search = '', doctorId, patientId } = {}) {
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

  /** @param {string} id */
  async getById(id) {
    await delay(150);
    const found = appointments.find((a) => a.id === id);
    if (!found) throw fail('الموعد غير موجود.');
    return clone(found);
  },

  /**
   * Create an appointment. Rejects past dates and double bookings on the same
   * doctor/date/time, and flips the matching slot to unavailable.
   * @param {import('../models/index.js').AppointmentInput} input
   * @returns {Promise<Appointment>}
   */
  async create(input) {
    await delay();
    const { doctorId, date, time } = input;

    if (date < today()) throw fail('لا يمكن الحجز في تاريخ ماضٍ.');

    const conflict = appointments.find(
      (a) => a.doctorId === doctorId && a.date === date && a.time === time && isActiveForSlot(a),
    );
    if (conflict) throw fail('هذا الموعد محجوز بالفعل. الرجاء اختيار وقت آخر.');

    const slot = slots.find(
      (s) => s.doctorId === doctorId && s.date === date && s.startTime === time,
    );
    if (slot && !slot.available) throw fail('هذا الوقت غير متاح للحجز.');

    const doctor = doctors.find((d) => d.id === doctorId);
    const appointment = {
      id: generateId('ap'),
      bookingNumber: generateBookingNumber(),
      patientId: input.patientId,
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

    appointments = [appointment, ...appointments];
    if (slot) slot.available = false;
    return clone(appointment);
  },

  /**
   * Update an appointment. When the schedule (date/time) changes it behaves like
   * a re-booking: rejects past dates, double bookings and unavailable slots, and
   * moves the slot reservation from the old time to the new one.
   * @param {string} id
   * @param {Partial<Appointment>} patch
   * @returns {Promise<Appointment>}
   */
  async update(id, patch) {
    await delay();
    const index = appointments.findIndex((a) => a.id === id);
    if (index === -1) throw fail('الموعد غير موجود.');

    const current = appointments[index];
    const nextDate = patch.date ?? current.date;
    const nextTime = patch.time ?? current.time;
    const scheduleChanged = nextDate !== current.date || nextTime !== current.time;

    if (patch.status && patch.status !== current.status) {
      const allowedTransition =
        current.status === APPOINTMENT_STATUS.PENDING &&
        patch.status === APPOINTMENT_STATUS.COMPLETED;
      if (!allowedTransition) throw fail('لا يمكن تغيير حالة هذا الموعد.');
    }

    if (scheduleChanged) {
      if (current.status !== APPOINTMENT_STATUS.PENDING) {
        throw fail('لا يمكن تعديل موعد غير معلّق.');
      }
      if (nextDate < today()) throw fail('لا يمكن الحجز في تاريخ ماضٍ.');

      const conflict = appointments.find(
        (a) =>
          a.id !== id &&
          a.doctorId === current.doctorId &&
          a.date === nextDate &&
          a.time === nextTime &&
          isActiveForSlot(a),
      );
      if (conflict) throw fail('هذا الموعد محجوز بالفعل. الرجاء اختيار وقت آخر.');

      const nextSlot = slots.find(
        (s) => s.doctorId === current.doctorId && s.date === nextDate && s.startTime === nextTime,
      );
      if (nextSlot && !nextSlot.available) throw fail('هذا الوقت غير متاح للحجز.');

      // Move the reservation: release the previous slot, occupy the new one.
      const previousSlot = slots.find(
        (s) =>
          s.doctorId === current.doctorId &&
          s.date === current.date &&
          s.startTime === current.time,
      );
      if (previousSlot) previousSlot.available = true;
      if (nextSlot) nextSlot.available = false;
    }

    appointments[index] = { ...current, ...patch, id, date: nextDate, time: nextTime };
    return clone(appointments[index]);
  },

  /**
   * Cancel an appointment and release its slot.
   * @param {string} id
   * @returns {Promise<Appointment>}
   */
  async cancel(id) {
    await delay();
    const index = appointments.findIndex((a) => a.id === id);
    if (index === -1) throw fail('الموعد غير موجود.');
    if (appointments[index].status === APPOINTMENT_STATUS.CANCELLED) {
      throw fail('الموعد ملغى بالفعل.');
    }
    if (appointments[index].status !== APPOINTMENT_STATUS.PENDING) {
      throw fail('لا يمكن إلغاء موعد مكتمل.');
    }
    appointments[index] = { ...appointments[index], status: APPOINTMENT_STATUS.CANCELLED };
    const slot = slots.find(
      (s) =>
        s.doctorId === appointments[index].doctorId &&
        s.date === appointments[index].date &&
        s.startTime === appointments[index].time,
    );
    if (slot) slot.available = true;
    return clone(appointments[index]);
  },
};

// ---------------------------------------------------------------------------
// Patients
// ---------------------------------------------------------------------------

export const patientsApi = {
  /** @param {string} id */
  async getById(id) {
    await delay(150);
    const found = patients.find((p) => p.id === id);
    if (!found) throw fail('الملف الطبي غير موجود.');
    return clone(found);
  },
};

/** Exposed so UI/debug tooling can show the configured (not selected) data source. */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
