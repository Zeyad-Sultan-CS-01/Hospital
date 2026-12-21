import { APPOINTMENT_STATUS } from '../models/enums.js';
import { generateId } from '../utils/id.js';
import { todayISO } from '../utils/format.js';
import { appointmentsApi, catalogApi, patientsApi } from './mockApi.js';
import { storage } from '../utils/storage.js';

/** @type {import('../models/index.js').Visit[]} */
let visits = null;
export const VISITS_STORAGE_KEY = 'shifaa.clinic.visits';
const VISITS_STORAGE_VERSION = 1;

const clone = (value) => JSON.parse(JSON.stringify(value));
const isIsoDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === Number(value.slice(0, 4)) &&
    date.getMonth() + 1 === Number(value.slice(5, 7)) &&
    date.getDate() === Number(value.slice(8, 10))
  );
};

const validVisitStatuses = new Set(['draft', 'completed']);
function workflowError(message) {
  const error = new Error(message);
  error.name = 'ClinicWorkflowError';
  return error;
}

function normalizeStoredVisits(value) {
  if (!Array.isArray(value)) throw workflowError('بيانات الزيارات المحفوظة غير صالحة.');
  const ids = new Set();
  const appointmentIds = new Set();
  return value.map((visit) => {
    if (
      !visit ||
      typeof visit !== 'object' ||
      typeof visit.id !== 'string' ||
      !visit.id.trim() ||
      ids.has(visit.id) ||
      typeof visit.appointmentId !== 'string' ||
      !visit.appointmentId.trim() ||
      appointmentIds.has(visit.appointmentId) ||
      typeof visit.patientId !== 'string' ||
      typeof visit.doctorId !== 'string' ||
      !isIsoDate(visit.visitDate) ||
      !validVisitStatuses.has(visit.status) ||
      !Array.isArray(visit.diagnoses) ||
      !Array.isArray(visit.prescriptions)
    ) {
      throw workflowError('بيانات الزيارات المحفوظة غير صالحة.');
    }
    ids.add(visit.id);
    appointmentIds.add(visit.appointmentId);
    return {
      ...visit,
      diagnoses: normalizeDiagnoses(visit.diagnoses),
      prescriptions: normalizePrescriptions(visit.prescriptions),
      clinicalNotes: String(visit.clinicalNotes ?? ''),
      createdAt: String(visit.createdAt ?? ''),
      updatedAt: String(visit.updatedAt ?? ''),
    };
  });
}

function readVisits() {
  const raw = storage.get(VISITS_STORAGE_KEY);
  if (raw === null) return [];
  try {
    const parsed = JSON.parse(raw);
    const records = Array.isArray(parsed) ? parsed : parsed?.visits;
    if (
      !Array.isArray(records) ||
      (!Array.isArray(parsed) && parsed?.version !== VISITS_STORAGE_VERSION)
    ) {
      throw new Error('unsupported visit store');
    }
    return normalizeStoredVisits(records);
  } catch {
    throw workflowError('تعذّر قراءة بيانات الزيارات المحفوظة. لم يتم استبدالها.');
  }
}

function ensureVisits() {
  if (visits !== null) {
    if (storage.get(VISITS_STORAGE_KEY) === null) visits = [];
    return visits;
  }
  visits = readVisits();
  return visits;
}

function persistVisits(nextVisits) {
  const serialized = JSON.stringify({
    version: VISITS_STORAGE_VERSION,
    visits: nextVisits,
  });
  if (!storage.set(VISITS_STORAGE_KEY, serialized)) {
    throw workflowError('تعذّر حفظ بيانات الزيارة في التخزين المحلي.');
  }
}

function replaceVisits(nextVisits) {
  persistVisits(nextVisits);
  visits = nextVisits;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('shifaa:visits-change'));
  }
}

function assertAppointmentDateIsToday(appointment) {
  if (appointment.date !== todayISO()) {
    throw workflowError(
      'لا يمكن تسجيل الوصول أو الانتظار أو بدء الكشف أو إكمال الموعد إلا في تاريخه المسجل.',
    );
  }
}

function normalizeDiagnoses(value) {
  if (!Array.isArray(value)) throw workflowError('قائمة التشخيصات غير صالحة.');
  return value.map((diagnosis) => {
    const name =
      typeof diagnosis === 'string' ? diagnosis.trim() : String(diagnosis?.name ?? '').trim();
    if (!name) throw workflowError('يجب إدخال اسم لكل تشخيص.');
    return {
      id: diagnosis?.id || generateId('diagnosis'),
      name,
      ...(diagnosis?.code ? { code: String(diagnosis.code).trim() } : {}),
    };
  });
}

function normalizePrescriptions(value) {
  if (!Array.isArray(value)) throw workflowError('قائمة الوصفات غير صالحة.');
  return value.map((prescription) => {
    const medication = String(prescription?.medication ?? '').trim();
    if (!medication) throw workflowError('يجب إدخال اسم الدواء لكل وصفة.');
    return {
      id: prescription.id || generateId('prescription'),
      medication,
      dose: String(prescription.dose ?? '').trim(),
      frequency: String(prescription.frequency ?? '').trim(),
      duration: String(prescription.duration ?? '').trim(),
      instructions: String(prescription.instructions ?? '').trim(),
    };
  });
}

async function assertVisitReferences({ appointmentId, patientId, doctorId }, actorDoctorId) {
  if (!appointmentId || !patientId || !doctorId) {
    throw workflowError('يجب ربط الزيارة بموعد ومريض وطبيب.');
  }
  if (!actorDoctorId || actorDoctorId !== doctorId) {
    throw workflowError('لا يمكن للطبيب الوصول إلى زيارة غير مسندة إليه.');
  }

  const [appointment, patient, doctor] = await Promise.all([
    appointmentsApi.getById(appointmentId),
    patientsApi.getById(patientId),
    catalogApi.getDoctorById(doctorId),
  ]);
  if (appointment.patientId !== patient.id || appointment.doctorId !== doctor.id) {
    throw workflowError('بيانات المريض والطبيب لا تطابق الموعد المرتبط بالزيارة.');
  }
  return { appointment, patient, doctor };
}

export const clinicWorkflow = {
  /** @param {string} patientId */
  lookupPatientById(patientId) {
    return patientsApi.getById(patientId);
  },

  /** Identify an appointment by its opaque QR reference without changing state. */
  lookupAppointmentByQrReference(reference) {
    return appointmentsApi.getByQrReference(reference);
  },

  /**
   * Validate a QR-identified appointment for the existing same-day check-in flow.
   * This method is read-only; reception must still call checkInAndQueue afterward.
   * @param {string} reference
   * @param {{ expectedPatientId?: string, expectedDoctorId?: string }} [expected]
   */
  async validateAppointmentQrCheckIn(reference, expected = {}) {
    const appointment = await this.lookupAppointmentByQrReference(reference);
    const [patient, doctor] = await Promise.all([
      patientsApi.getById(appointment.patientId),
      catalogApi.getDoctorById(appointment.doctorId),
    ]);
    if (
      patient.id !== appointment.patientId ||
      doctor.id !== appointment.doctorId ||
      (expected.expectedPatientId && expected.expectedPatientId !== patient.id) ||
      (expected.expectedDoctorId && expected.expectedDoctorId !== doctor.id)
    ) {
      throw workflowError('بيانات المريض أو الطبيب لا تطابق الموعد المرتبط بمعرّف QR.');
    }
    if (appointment.status === APPOINTMENT_STATUS.CANCELLED) {
      throw workflowError('لا يمكن تسجيل الوصول لموعد ملغى.');
    }
    if (appointment.status === APPOINTMENT_STATUS.COMPLETED) {
      throw workflowError('لا يمكن تسجيل الوصول لموعد مكتمل.');
    }
    if (appointment.status === APPOINTMENT_STATUS.CHECKED_IN) {
      throw workflowError('تم تسجيل وصول المريض مسبقاً.');
    }
    if (![APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED].includes(appointment.status)) {
      throw workflowError('لا يمكن تسجيل الوصول لهذا الموعد في حالته الحالية.');
    }
    assertAppointmentDateIsToday(appointment);
    return appointment;
  },

  /** Check a patient in against their own appointment. */
  async checkIn(appointmentId, patientId) {
    const appointment = await appointmentsApi.getById(appointmentId);
    assertAppointmentDateIsToday(appointment);
    if (!patientId || appointment.patientId !== patientId) {
      throw workflowError('معرّف المريض لا يطابق الموعد.');
    }
    await patientsApi.getById(patientId);
    if (![APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED].includes(appointment.status)) {
      throw workflowError('لا يمكن تسجيل وصول هذا الموعد في حالته الحالية.');
    }
    return appointmentsApi.update(appointmentId, { status: APPOINTMENT_STATUS.CHECKED_IN });
  },

  /** Validate patient ownership, register arrival and put the patient in one doctor queue. */
  async checkInAndQueue(appointmentId, patientId) {
    const appointment = await appointmentsApi.getById(appointmentId);
    assertAppointmentDateIsToday(appointment);
    const checkedIn = await this.checkIn(appointmentId, patientId);
    return this.enterWaitingQueue(checkedIn.id);
  },

  /** Move a checked-in patient into the assigned doctor's waiting queue. */
  async enterWaitingQueue(appointmentId) {
    const appointment = await appointmentsApi.getById(appointmentId);
    assertAppointmentDateIsToday(appointment);
    if (appointment.status !== APPOINTMENT_STATUS.CHECKED_IN) {
      throw workflowError('يجب تسجيل وصول المريض قبل إضافته إلى قائمة الانتظار.');
    }
    return appointmentsApi.update(appointmentId, { status: APPOINTMENT_STATUS.WAITING });
  },

  /** @param {string} doctorId @param {{ date?: string }} [options] */
  async getWaitingQueue(doctorId, { date = todayISO() } = {}) {
    await catalogApi.getDoctorById(doctorId);
    const queue = await appointmentsApi.list({
      doctorId,
      date,
      status: APPOINTMENT_STATUS.WAITING,
    });
    return queue.sort((left, right) => {
      const appointmentOrder = `${left.date}T${left.time}`.localeCompare(
        `${right.date}T${right.time}`,
      );
      return (
        appointmentOrder ||
        String(left.checkedInAt ?? '').localeCompare(String(right.checkedInAt ?? '')) ||
        left.id.localeCompare(right.id)
      );
    });
  },

  /** Read an appointment only when it belongs to the acting doctor. */
  async getAppointmentForDoctor(appointmentId, actorDoctorId) {
    const appointment = await appointmentsApi.getById(appointmentId);
    if (!actorDoctorId || appointment.doctorId !== actorDoctorId) {
      throw workflowError('لا يمكن للطبيب الوصول إلى موعد طبيب آخر.');
    }
    return appointment;
  },

  /** Return the visit linked to an appointment for its assigned doctor. */
  async getVisitByAppointmentId(appointmentId, actorDoctorId) {
    ensureVisits();
    const appointment = await this.getAppointmentForDoctor(appointmentId, actorDoctorId);
    return clone(visits.find((visit) => visit.appointmentId === appointment.id) ?? null);
  },

  /** @param {string} appointmentId @param {string} doctorId */
  reassignDoctor(appointmentId, doctorId) {
    return appointmentsApi.reassignDoctor(appointmentId, doctorId);
  },

  /** @param {string} appointmentId @param {string} status */
  transitionAppointmentStatus(appointmentId, status) {
    if (status === APPOINTMENT_STATUS.CANCELLED) return appointmentsApi.cancel(appointmentId);
    if (status === APPOINTMENT_STATUS.CHECKED_IN) {
      throw workflowError('استخدم إجراء تسجيل الوصول للتحقق من المريض والموعد.');
    }
    if (status === APPOINTMENT_STATUS.WAITING) {
      return this.enterWaitingQueue(appointmentId);
    }
    return appointmentsApi.update(appointmentId, { status });
  },

  /** Create a consultation draft for an appointment currently in consultation. */
  async createVisit(input, actorDoctorId) {
    ensureVisits();
    const { appointment } = await assertVisitReferences(input, actorDoctorId);
    if (appointment.status !== APPOINTMENT_STATUS.IN_CONSULTATION) {
      throw workflowError('لا يمكن إنشاء زيارة قبل بدء الكشف.');
    }
    if (visits.some((visit) => visit.appointmentId === input.appointmentId)) {
      throw workflowError('توجد زيارة مرتبطة بهذا الموعد بالفعل.');
    }
    if (input.status && input.status !== 'draft') {
      throw workflowError('يجب إنشاء الزيارة كمسودة ثم إكمالها.');
    }
    const visitDate = input.visitDate ?? appointment.date;
    if (!isIsoDate(visitDate)) throw workflowError('تاريخ الزيارة غير صالح.');
    const timestamp = new Date().toISOString();
    const visit = {
      id: generateId('visit'),
      appointmentId: input.appointmentId,
      patientId: input.patientId,
      doctorId: input.doctorId,
      visitDate,
      diagnoses: normalizeDiagnoses(input.diagnoses ?? []),
      prescriptions: normalizePrescriptions(input.prescriptions ?? []),
      clinicalNotes: String(input.clinicalNotes ?? '').trim(),
      status: 'draft',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    replaceVisits([...visits, visit]);
    return clone(visit);
  },

  /** Update a draft visit; IDs and its appointment/patient/doctor relation are immutable. */
  async updateVisit(visitId, patch, actorDoctorId) {
    ensureVisits();
    const index = visits.findIndex((visit) => visit.id === visitId);
    if (index < 0) throw workflowError('الزيارة غير موجودة.');
    const current = visits[index];
    if (actorDoctorId !== current.doctorId) throw workflowError('لا يمكن تعديل زيارة طبيب آخر.');
    if (current.status !== 'draft') throw workflowError('لا يمكن تعديل زيارة مكتملة.');
    for (const key of ['appointmentId', 'patientId', 'doctorId', 'id']) {
      if (patch[key] !== undefined && patch[key] !== current[key]) {
        throw workflowError('لا يمكن تغيير ارتباطات الزيارة بعد إنشائها.');
      }
    }
    const visitDate = patch.visitDate ?? current.visitDate;
    if (!isIsoDate(visitDate)) throw workflowError('تاريخ الزيارة غير صالح.');
    const updated = {
      ...current,
      visitDate,
      diagnoses:
        patch.diagnoses === undefined ? current.diagnoses : normalizeDiagnoses(patch.diagnoses),
      prescriptions:
        patch.prescriptions === undefined
          ? current.prescriptions
          : normalizePrescriptions(patch.prescriptions),
      clinicalNotes:
        patch.clinicalNotes === undefined
          ? current.clinicalNotes
          : String(patch.clinicalNotes).trim(),
      updatedAt: new Date().toISOString(),
    };
    const nextVisits = [...visits];
    nextVisits[index] = updated;
    replaceVisits(nextVisits);
    return clone(updated);
  },

  /** Complete a draft consultation and complete its appointment in the same workflow call. */
  async completeVisit(visitId, actorDoctorId) {
    ensureVisits();
    const current = visits.find((visit) => visit.id === visitId);
    if (!current) throw workflowError('الزيارة غير موجودة.');
    if (actorDoctorId !== current.doctorId) throw workflowError('لا يمكن إكمال زيارة طبيب آخر.');
    if (current.status !== 'draft') throw workflowError('الزيارة مكتملة بالفعل.');
    const hasDiagnosis =
      Array.isArray(current.diagnoses) &&
      current.diagnoses.some((diagnosis) => String(diagnosis?.name ?? '').trim().length > 0);
    if (!hasDiagnosis) {
      throw workflowError('يجب إدخال التشخيص قبل إكمال الزيارة');
    }
    const hasInvalidPrescription =
      Array.isArray(current.prescriptions) &&
      current.prescriptions.some((prescription) => !String(prescription?.medication ?? '').trim());
    if (hasInvalidPrescription) {
      throw workflowError('يجب إدخال اسم الدواء لكل وصفة.');
    }
    const appointment = await appointmentsApi.getById(current.appointmentId);
    if (
      appointment.patientId !== current.patientId ||
      appointment.doctorId !== current.doctorId ||
      appointment.status !== APPOINTMENT_STATUS.IN_CONSULTATION
    ) {
      throw workflowError('حالة الموعد أو ارتباطاته لا تسمح بإكمال هذه الزيارة.');
    }
    const completed = {
      ...current,
      status: 'completed',
      updatedAt: new Date().toISOString(),
    };
    const nextVisits = [...visits];
    const index = nextVisits.findIndex((visit) => visit.id === visitId);
    nextVisits[index] = completed;
    replaceVisits(nextVisits);
    try {
      await appointmentsApi.update(appointment.id, { status: APPOINTMENT_STATUS.COMPLETED });
    } catch (error) {
      replaceVisits(visits.map((visit) => (visit.id === visitId ? current : visit)));
      throw error;
    }
    return clone(completed);
  },

  /** Return completed patient visits; history is derived from visit records. */
  async getVisitsByPatientId(patientId, actorPatientId) {
    ensureVisits();
    if (!actorPatientId || actorPatientId !== patientId) {
      throw workflowError('لا يمكن عرض سجل مريض آخر.');
    }
    await patientsApi.getById(patientId);
    return clone(
      visits
        .filter((visit) => visit.patientId === patientId && visit.status === 'completed')
        .sort(
          (left, right) =>
            right.visitDate.localeCompare(left.visitDate) ||
            right.createdAt.localeCompare(left.createdAt),
        ),
    );
  },

  /** Doctor history is scoped to the authenticated doctor's own ID. @param {string} doctorId @param {string} actorDoctorId */
  async getVisitsByDoctorId(doctorId, actorDoctorId) {
    ensureVisits();
    if (!actorDoctorId || actorDoctorId !== doctorId) {
      throw workflowError('لا يمكن للطبيب عرض زيارات طبيب آخر.');
    }
    await catalogApi.getDoctorById(doctorId);
    return clone(
      visits
        .filter((visit) => visit.doctorId === doctorId)
        .sort(
          (left, right) =>
            right.visitDate.localeCompare(left.visitDate) ||
            right.createdAt.localeCompare(left.createdAt),
        ),
    );
  },
};

export function resetClinicWorkflowStore() {
  visits = null;
}
