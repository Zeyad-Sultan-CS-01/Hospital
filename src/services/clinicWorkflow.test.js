import { beforeEach, describe, expect, it } from 'vitest';
import { APPOINTMENT_STATUS } from '../models/enums.js';
import { todayISO } from '../utils/format.js';
import { registerUser } from './authService.js';
import { clinicWorkflow, resetClinicWorkflowStore } from './clinicWorkflow.js';
import {
  APPOINTMENTS_STORAGE_KEY,
  appointmentsApi,
  catalogApi,
  findBookingConflict,
} from './mockApi.js';

let sequence = 0;

function futureDate(days = 30) {
  const date = new Date();
  date.setDate(date.getDate() + days + sequence);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

function todayDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

async function createAppointment({ patientId = 'pt_1', doctorId = 'dr_1', date } = {}) {
  sequence += 1;
  const appointmentDate = date ?? futureDate();
  const availableSlot = (await catalogApi.listDoctorAvailability(doctorId, { days: 60 })).find(
    (slot) => slot.date === appointmentDate,
  );
  if (!availableSlot) throw new Error('Test fixture did not find an available slot.');
  return appointmentsApi.create({
    patientId,
    patientName: 'مريض سير العمل',
    patientPhone: '01000000000',
    doctorId,
    date: appointmentDate,
    time: availableSlot.startTime,
  });
}

async function startConsultation(appointment) {
  await clinicWorkflow.checkIn(appointment.id, appointment.patientId);
  await clinicWorkflow.enterWaitingQueue(appointment.id);
  return clinicWorkflow.transitionAppointmentStatus(
    appointment.id,
    APPOINTMENT_STATUS.IN_CONSULTATION,
  );
}

beforeEach(() => {
  localStorage.clear();
  resetClinicWorkflowStore();
  localStorage.setItem(
    APPOINTMENTS_STORAGE_KEY,
    JSON.stringify({ version: 1, appointments: [], walkInPatients: [] }),
  );
  appointmentsApi.refresh();
});

describe('patient lookup by internal ID', () => {
  it('returns registered patient account details through the shared patient lookup', async () => {
    const session = await registerUser({
      fullName: 'مريض مسجل للاختبار',
      email: `clinic-${Date.now()}@example.test`,
      phone: '01512345678',
      password: 'ClinicPass123',
      confirmPassword: 'ClinicPass123',
    });
    const patient = await clinicWorkflow.lookupPatientById(session.user.id);

    expect(patient).toMatchObject({
      id: session.user.id,
      name: session.user.name,
      phone: '01512345678',
    });
  });

  it('preserves walk-in patient records and their appointment relationship', async () => {
    const appointment = await appointmentsApi.create({
      patientId: 'walkin',
      patientName: 'مراجع دون حجز',
      patientPhone: '01199999999',
      doctorId: 'dr_1',
      date: futureDate(35),
      time: '10:00',
    });
    const patient = await clinicWorkflow.lookupPatientById(appointment.patientId);

    expect(patient).toMatchObject({
      id: appointment.patientId,
      name: 'مراجع دون حجز',
      phone: '01199999999',
    });
    expect((await appointmentsApi.getById(appointment.id)).patientId).toBe(patient.id);
  });
});

describe('appointment workflow transitions', () => {
  it('uses the local current date when no queue date is supplied', async () => {
    const appointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض قائمة الانتظار',
      patientPhone: '01000000000',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '11:30',
    });

    await clinicWorkflow.checkInAndQueue(appointment.id, appointment.patientId);

    await expect(clinicWorkflow.getWaitingQueue('dr_1')).resolves.toEqual([
      expect.objectContaining({ id: appointment.id, date: todayDate() }),
    ]);
  });

  it('validates a QR appointment without changing status and leaves check-in to the reception workflow', async () => {
    const appointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض QR للاختبار',
      patientPhone: '01000000000',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '11:30',
    });

    const identified = await clinicWorkflow.validateAppointmentQrCheckIn(
      appointment.appointmentQrReference,
      { expectedPatientId: 'pt_1', expectedDoctorId: 'dr_1' },
    );
    expect(identified).toMatchObject({ id: appointment.id, status: APPOINTMENT_STATUS.PENDING });
    expect(identified).not.toHaveProperty('patientPhone');
    expect(identified).not.toHaveProperty('notes');
    await expect(appointmentsApi.getById(appointment.id)).resolves.toMatchObject({
      status: APPOINTMENT_STATUS.PENDING,
    });

    const waiting = await clinicWorkflow.checkInAndQueue(identified.id, identified.patientId);
    expect(waiting.status).toBe(APPOINTMENT_STATUS.WAITING);
    await clinicWorkflow.transitionAppointmentStatus(
      appointment.id,
      APPOINTMENT_STATUS.IN_CONSULTATION,
    );
  }, 15000);

  it('rejects QR check-in validation for a mismatched patient or doctor', async () => {
    const appointment = await createAppointment();
    await expect(
      clinicWorkflow.validateAppointmentQrCheckIn(appointment.appointmentQrReference, {
        expectedPatientId: 'pt_2',
      }),
    ).rejects.toThrow('لا تطابق');
    await expect(
      clinicWorkflow.validateAppointmentQrCheckIn(appointment.appointmentQrReference, {
        expectedDoctorId: 'dr_2',
      }),
    ).rejects.toThrow('لا تطابق');
  }, 15000);

  it('rejects QR check-in validation for future, cancelled, completed, or already checked-in appointments', async () => {
    const future = await createAppointment();
    await expect(
      clinicWorkflow.validateAppointmentQrCheckIn(future.appointmentQrReference),
    ).rejects.toThrow('تاريخه المسجل');

    const cancelled = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض موعد ملغى',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '10:00',
    });
    await appointmentsApi.cancel(cancelled.id);
    await expect(
      clinicWorkflow.validateAppointmentQrCheckIn(cancelled.appointmentQrReference),
    ).rejects.toThrow('ملغى');

    const completed = await appointmentsApi.create({
      patientId: 'pt_2',
      patientName: 'مريض موعد مكتمل',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '10:30',
    });
    await clinicWorkflow.checkInAndQueue(completed.id, completed.patientId);
    await clinicWorkflow.transitionAppointmentStatus(
      completed.id,
      APPOINTMENT_STATUS.IN_CONSULTATION,
    );
    await clinicWorkflow.transitionAppointmentStatus(completed.id, APPOINTMENT_STATUS.COMPLETED);
    await expect(
      clinicWorkflow.validateAppointmentQrCheckIn(completed.appointmentQrReference),
    ).rejects.toThrow('مكتمل');

    const checkedIn = await appointmentsApi.create({
      patientId: 'pt_3',
      patientName: 'مريض تم وصوله',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '16:00',
    });
    await clinicWorkflow.checkIn(checkedIn.id, checkedIn.patientId);
    await expect(
      clinicWorkflow.validateAppointmentQrCheckIn(checkedIn.appointmentQrReference),
    ).rejects.toThrow('مسبقاً');
  }, 15000);

  it('registers arrival and places a patient in exactly one assigned doctor queue', async () => {
    const appointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض وصول',
      patientPhone: '01000000000',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '16:00',
    });
    const waiting = await clinicWorkflow.checkInAndQueue(appointment.id, 'pt_1');
    expect(waiting.status).toBe(APPOINTMENT_STATUS.WAITING);
    expect(waiting.checkedInAt).toBeTruthy();
    expect(
      (await clinicWorkflow.getWaitingQueue('dr_1', { date: appointment.date })).map(
        (row) => row.id,
      ),
    ).toEqual([appointment.id]);
    expect(await clinicWorkflow.getWaitingQueue('dr_2', { date: appointment.date })).toEqual([]);
    await expect(clinicWorkflow.checkInAndQueue(appointment.id, 'pt_1')).rejects.toThrow();
  }, 15000);

  it('orders a doctor queue by appointment time and then arrival time', async () => {
    const later = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'موعد متأخر',
      patientPhone: '01000000000',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '16:30',
    });
    const earlier = await appointmentsApi.create({
      patientId: 'pt_2',
      patientName: 'موعد مبكر',
      patientPhone: '01000000001',
      doctorId: 'dr_1',
      date: later.date,
      time: '16:00',
    });
    await clinicWorkflow.checkInAndQueue(later.id, later.patientId);
    await clinicWorkflow.checkInAndQueue(earlier.id, earlier.patientId);
    const queue = await clinicWorkflow.getWaitingQueue('dr_1', { date: later.date });
    const queueIds = queue.map((item) => item.id);
    expect(queueIds.indexOf(earlier.id)).toBeLessThan(queueIds.indexOf(later.id));
  }, 15000);

  it('rejects check-in for cancelled and completed appointments', async () => {
    const cancelled = await createAppointment();
    await clinicWorkflow.transitionAppointmentStatus(cancelled.id, APPOINTMENT_STATUS.CANCELLED);
    await expect(
      clinicWorkflow.checkInAndQueue(cancelled.id, cancelled.patientId),
    ).rejects.toThrow();

    const completed = await createAppointment({ date: todayDate() });
    await startConsultation(completed);
    await clinicWorkflow.transitionAppointmentStatus(completed.id, APPOINTMENT_STATUS.COMPLETED);
    await expect(
      clinicWorkflow.checkInAndQueue(completed.id, completed.patientId),
    ).rejects.toThrow();
  }, 15000);

  it('rejects front-desk check-in for a future appointment', async () => {
    const appointment = await createAppointment();
    await expect(
      clinicWorkflow.checkInAndQueue(appointment.id, appointment.patientId),
    ).rejects.toThrow('تاريخه المسجل');
  }, 15000);

  it('checks in the matching patient and only then enters the doctor waiting queue', async () => {
    const appointment = await createAppointment({ date: todayDate() });

    await expect(
      clinicWorkflow.transitionAppointmentStatus(appointment.id, APPOINTMENT_STATUS.WAITING),
    ).rejects.toThrow();
    await expect(clinicWorkflow.checkIn(appointment.id, 'pt_2')).rejects.toThrow('لا يطابق');

    const checkedIn = await clinicWorkflow.checkIn(appointment.id, appointment.patientId);
    expect(checkedIn.status).toBe(APPOINTMENT_STATUS.CHECKED_IN);
    expect(checkedIn.checkedInAt).toBeTruthy();
    await expect(clinicWorkflow.checkIn(appointment.id, appointment.patientId)).rejects.toThrow();

    const waiting = await clinicWorkflow.enterWaitingQueue(appointment.id);
    expect(waiting.status).toBe(APPOINTMENT_STATUS.WAITING);
    const queue = await clinicWorkflow.getWaitingQueue(appointment.doctorId, {
      date: appointment.date,
    });
    expect(queue.map((item) => item.id)).toContain(appointment.id);
    await expect(clinicWorkflow.enterWaitingQueue(appointment.id)).rejects.toThrow();

    const inConsultation = await clinicWorkflow.transitionAppointmentStatus(
      appointment.id,
      APPOINTMENT_STATUS.IN_CONSULTATION,
    );
    expect(inConsultation.status).toBe(APPOINTMENT_STATUS.IN_CONSULTATION);
    expect(
      await clinicWorkflow.getWaitingQueue(appointment.doctorId, { date: appointment.date }),
    ).toEqual([]);
  }, 15000);

  it('supports allowed transitions and rejects reopening terminal appointments', async () => {
    const appointment = await createAppointment({ date: todayDate() });
    expect(
      (
        await clinicWorkflow.transitionAppointmentStatus(
          appointment.id,
          APPOINTMENT_STATUS.CONFIRMED,
        )
      ).status,
    ).toBe(APPOINTMENT_STATUS.CONFIRMED);
    expect((await clinicWorkflow.checkIn(appointment.id, appointment.patientId)).status).toBe(
      APPOINTMENT_STATUS.CHECKED_IN,
    );
    await clinicWorkflow.enterWaitingQueue(appointment.id);
    await clinicWorkflow.transitionAppointmentStatus(
      appointment.id,
      APPOINTMENT_STATUS.IN_CONSULTATION,
    );
    await expect(appointmentsApi.cancel(appointment.id)).rejects.toThrow();
    await clinicWorkflow.transitionAppointmentStatus(appointment.id, APPOINTMENT_STATUS.COMPLETED);
    await expect(
      clinicWorkflow.transitionAppointmentStatus(appointment.id, APPOINTMENT_STATUS.WAITING),
    ).rejects.toThrow();
  }, 15000);

  it('reassigns appointments to an existing doctor and prevents reassignment after consultation starts', async () => {
    const appointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض إعادة إسناد',
      patientPhone: '01000000000',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '09:30',
    });
    const reassigned = await clinicWorkflow.reassignDoctor(appointment.id, 'dr_2');
    expect(reassigned).toMatchObject({ doctorId: 'dr_2', doctorName: 'د. منى العتيبي' });
    await expect(clinicWorkflow.reassignDoctor(appointment.id, 'unknown-doctor')).rejects.toThrow();

    const unavailable = await appointmentsApi.create({
      patientId: 'pt_2',
      patientName: 'موعد غير متاح',
      patientPhone: '01000000001',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '10:30',
    });
    await expect(clinicWorkflow.reassignDoctor(unavailable.id, 'dr_2')).rejects.toThrow('غير متاح');

    await clinicWorkflow.checkIn(appointment.id, appointment.patientId);
    await clinicWorkflow.enterWaitingQueue(appointment.id);
    await clinicWorkflow.transitionAppointmentStatus(
      appointment.id,
      APPOINTMENT_STATUS.IN_CONSULTATION,
    );
    await expect(clinicWorkflow.reassignDoctor(appointment.id, 'dr_3')).rejects.toThrow();

    const conflicting = await createAppointment();
    await appointmentsApi.create({
      patientId: 'pt_2',
      patientName: 'موعد الطبيب المستهدف',
      doctorId: 'dr_2',
      date: conflicting.date,
      time: conflicting.time,
    });
    await expect(clinicWorkflow.reassignDoctor(conflicting.id, 'dr_2')).rejects.toThrow('محجوز');
  }, 15000);

  it('moves an already waiting patient to the newly assigned doctor queue', async () => {
    const appointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض إعادة إسناد',
      patientPhone: '01000000000',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '11:30',
    });
    await clinicWorkflow.checkInAndQueue(appointment.id, appointment.patientId);
    await clinicWorkflow.reassignDoctor(appointment.id, 'dr_2');

    expect(
      (await clinicWorkflow.getWaitingQueue('dr_1', { date: appointment.date })).some(
        (row) => row.id === appointment.id,
      ),
    ).toBe(false);
    expect(
      (await clinicWorkflow.getWaitingQueue('dr_2', { date: appointment.date })).map(
        (row) => row.id,
      ),
    ).toEqual([appointment.id]);
  }, 15000);

  it('rejects check-in for an appointment whose patient record is missing', async () => {
    const appointment = await createAppointment({ patientId: 'missing-patient' });
    await expect(clinicWorkflow.checkIn(appointment.id, appointment.patientId)).rejects.toThrow();
  });

  it('moves the reserved slot when an appointment is reassigned', async () => {
    const [sourceSlots, targetSlots] = await Promise.all([
      catalogApi.listDoctorAvailability('dr_1'),
      catalogApi.listDoctorAvailability('dr_2'),
    ]);
    const targetKeys = new Set(targetSlots.map((slot) => `${slot.date}|${slot.startTime}`));
    const sharedSlot = sourceSlots.find(
      (slot) => slot.date > todayISO() && targetKeys.has(`${slot.date}|${slot.startTime}`),
    );
    expect(sharedSlot).toBeTruthy();

    const appointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض نقل الموعد',
      doctorId: 'dr_1',
      date: sharedSlot.date,
      time: sharedSlot.startTime,
    });
    await clinicWorkflow.reassignDoctor(appointment.id, 'dr_2');

    expect(
      (await catalogApi.listDoctorAvailability('dr_1')).some(
        (slot) => slot.date === sharedSlot.date && slot.startTime === sharedSlot.startTime,
      ),
    ).toBe(true);
    expect(
      (await catalogApi.listDoctorAvailability('dr_2')).some(
        (slot) => slot.date === sharedSlot.date && slot.startTime === sharedSlot.startTime,
      ),
    ).toBe(false);
  }, 15000);
});

describe('arrival confirmation rules', () => {
  it('confirms arrival and queues the patient for a today appointment', async () => {
    const appointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض وصول اليوم',
      patientPhone: '01000000000',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '11:30',
    });

    const identified = await clinicWorkflow.validateAppointmentQrCheckIn(
      appointment.appointmentQrReference,
    );
    expect(identified.status).toBe(APPOINTMENT_STATUS.PENDING);

    const waiting = await clinicWorkflow.checkInAndQueue(appointment.id, appointment.patientId);
    expect(waiting.status).toBe(APPOINTMENT_STATUS.WAITING);
    await expect(
      clinicWorkflow.checkInAndQueue(appointment.id, appointment.patientId),
    ).rejects.toThrow();
  }, 15000);

  it('rejects a tomorrow appointment in both the workflow and the mock API', async () => {
    const appointment = await createAppointment();
    await expect(
      clinicWorkflow.validateAppointmentQrCheckIn(appointment.appointmentQrReference),
    ).rejects.toThrow('تاريخه المسجل');
    await expect(
      appointmentsApi.update(appointment.id, { status: APPOINTMENT_STATUS.CHECKED_IN }),
    ).rejects.toThrow('تاريخه المسجل');
  }, 15000);

  it('rejects a cancelled appointment in both the workflow and the mock API', async () => {
    const appointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض موعد ملغى',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '10:00',
    });
    await appointmentsApi.cancel(appointment.id);

    await expect(
      clinicWorkflow.validateAppointmentQrCheckIn(appointment.appointmentQrReference),
    ).rejects.toThrow('ملغى');
    await expect(
      appointmentsApi.update(appointment.id, { status: APPOINTMENT_STATUS.CHECKED_IN }),
    ).rejects.toThrow();
  }, 15000);
});

describe('booking conflict rules', () => {
  it('rejects an active same-patient same-doctor day, same-time, and same-slot booking', async () => {
    const date = futureDate(45);
    const doctorSlots = await catalogApi.listDoctorAvailability('dr_1', { days: 60 });
    const firstSlot = doctorSlots.find((slot) => slot.date === date);
    const secondSlot = doctorSlots.find(
      (slot) => slot.date === date && slot.startTime !== firstSlot?.startTime,
    );
    expect(firstSlot).toBeTruthy();
    expect(secondSlot).toBeTruthy();

    await appointmentsApi.create({
      patientId: 'pt_conflict_1',
      patientName: 'مريض التعارض',
      doctorId: 'dr_1',
      date,
      time: firstSlot.startTime,
    });
    await expect(
      appointmentsApi.create({
        patientId: 'pt_conflict_1',
        patientName: 'مريض التعارض',
        doctorId: 'dr_1',
        date,
        time: secondSlot.startTime,
      }),
    ).rejects.toThrow('لديك موعد نشط مع هذا الطبيب في نفس اليوم');
    await expect(
      appointmentsApi.create({
        patientId: 'pt_conflict_1',
        patientName: 'مريض التعارض',
        doctorId: 'dr_2',
        date,
        time: firstSlot.startTime,
      }),
    ).rejects.toThrow('لديك موعد آخر في نفس الوقت');
    await expect(
      appointmentsApi.create({
        patientId: 'pt_conflict_2',
        patientName: 'مريض الموعد المحجوز',
        doctorId: 'dr_1',
        date,
        time: firstSlot.startTime,
      }),
    ).rejects.toThrow('هذا الموعد محجوز بالفعل');
  }, 15000);

  it('allows a different doctor at a different time and allows booking after cancellation', async () => {
    const date = futureDate(46);
    const first = await createAppointment({ patientId: 'pt_conflict_3', date });
    const otherDoctorSlot = (await catalogApi.listDoctorAvailability('dr_2', { days: 60 })).find(
      (slot) => slot.date === date && slot.startTime !== first.time,
    );
    expect(otherDoctorSlot).toBeTruthy();

    await expect(
      appointmentsApi.create({
        patientId: 'pt_conflict_3',
        patientName: 'مريض طبيب آخر',
        doctorId: 'dr_2',
        date,
        time: otherDoctorSlot.startTime,
      }),
    ).resolves.toBeTruthy();

    await appointmentsApi.cancel(first.id);
    await expect(
      appointmentsApi.create({
        patientId: 'pt_conflict_3',
        patientName: 'مريض بعد الإلغاء',
        doctorId: first.doctorId,
        date: first.date,
        time: first.time,
      }),
    ).resolves.toBeTruthy();
  }, 15000);

  it('excludes the appointment itself when rescheduling', async () => {
    const appointment = await createAppointment({ patientId: 'pt_conflict_4' });
    const alternateSlot = (
      await catalogApi.listDoctorAvailability(appointment.doctorId, {
        days: 60,
      })
    ).find((slot) => slot.date === appointment.date && slot.startTime !== appointment.time);
    expect(alternateSlot).toBeTruthy();

    await expect(
      appointmentsApi.update(appointment.id, {
        date: appointment.date,
        time: alternateSlot.startTime,
      }),
    ).resolves.toMatchObject({ id: appointment.id, time: alternateSlot.startTime });
  }, 15000);

  it('applies the same conflict rules to reception walk-in bookings by phone', async () => {
    const date = futureDate(47);
    const slots = await catalogApi.listDoctorAvailability('dr_1', { days: 60 });
    const firstSlot = slots.find((slot) => slot.date === date);
    const secondSlot = slots.find(
      (slot) => slot.date === date && slot.startTime !== firstSlot?.startTime,
    );
    expect(firstSlot).toBeTruthy();
    expect(secondSlot).toBeTruthy();

    await appointmentsApi.create({
      patientId: 'walkin',
      patientName: 'مريض استقبال',
      patientPhone: '01055555511',
      doctorId: 'dr_1',
      date,
      time: firstSlot.startTime,
    });
    await expect(
      appointmentsApi.create({
        patientId: 'walkin',
        patientName: 'مريض استقبال',
        patientPhone: '01055555511',
        doctorId: 'dr_1',
        date,
        time: secondSlot.startTime,
      }),
    ).rejects.toThrow('لديك موعد نشط مع هذا الطبيب في نفس اليوم');
  }, 15000);

  it('returns no conflict for cancelled or completed records', () => {
    expect(
      findBookingConflict(
        [
          {
            id: 'cancelled',
            patientId: 'pt_1',
            doctorId: 'dr_1',
            date: '2035-01-01',
            time: '09:00',
            status: APPOINTMENT_STATUS.CANCELLED,
          },
          {
            id: 'completed',
            patientId: 'pt_1',
            doctorId: 'dr_1',
            date: '2035-01-02',
            time: '09:00',
            status: APPOINTMENT_STATUS.COMPLETED,
          },
        ],
        { patientId: 'pt_1', doctorId: 'dr_1', date: '2035-01-03', time: '09:00' },
      ),
    ).toBeNull();
  });
});

describe('visit data integrity and ownership', () => {
  it('persists a visit and its clinical data after the workflow store is reloaded', async () => {
    const appointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض زيارة محفوظة',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '11:30',
    });
    await startConsultation(appointment);
    const visit = await clinicWorkflow.createVisit(
      {
        appointmentId: appointment.id,
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
        visitDate: appointment.date,
        diagnoses: [{ name: 'إجهاد' }],
        prescriptions: [{ medication: 'دواء تجريبي', dose: 'قرص' }],
        clinicalNotes: 'ملاحظة محفوظة',
      },
      appointment.doctorId,
    );

    resetClinicWorkflowStore();

    await expect(
      clinicWorkflow.getVisitByAppointmentId(appointment.id, appointment.doctorId),
    ).resolves.toMatchObject({
      id: visit.id,
      diagnoses: [{ name: 'إجهاد' }],
      prescriptions: [{ medication: 'دواء تجريبي', dose: 'قرص' }],
      clinicalNotes: 'ملاحظة محفوظة',
    });
  });

  it('creates one draft visit for a matching in-consultation appointment', async () => {
    const appointment = await createAppointment({ date: todayDate() });
    await startConsultation(appointment);
    const input = {
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      diagnoses: [{ name: 'ارتفاع ضغط الدم', code: 'I10' }],
      prescriptions: [
        { medication: 'دواء تجريبي', dose: 'قرص واحد', frequency: 'مرة يومياً', duration: 'أسبوع' },
      ],
      clinicalNotes: 'متابعة الضغط بعد أسبوع.',
    };
    const visit = await clinicWorkflow.createVisit(input, appointment.doctorId);

    expect(visit).toMatchObject({
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      status: 'draft',
      clinicalNotes: input.clinicalNotes,
    });
    expect(visit.diagnoses[0]).toMatchObject({ name: 'ارتفاع ضغط الدم', code: 'I10' });
    expect(visit.prescriptions[0]).toMatchObject({ medication: 'دواء تجريبي', dose: 'قرص واحد' });
    await expect(clinicWorkflow.createVisit(input, appointment.doctorId)).rejects.toThrow('بالفعل');
  }, 15000);

  it('rejects mismatched patient/doctor references, non-owner doctors, and cancelled appointments', async () => {
    const appointment = await createAppointment({ date: todayDate() });
    await startConsultation(appointment);
    const input = {
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
    };
    await expect(clinicWorkflow.createVisit(input, 'dr_2')).rejects.toThrow('غير مسندة إليه');
    await expect(
      clinicWorkflow.createVisit({ ...input, patientId: 'pt_2' }, appointment.doctorId),
    ).rejects.toThrow('لا تطابق الموعد');
    await expect(
      clinicWorkflow.createVisit({ ...input, doctorId: 'dr_2' }, 'dr_2'),
    ).rejects.toThrow();
    await expect(
      clinicWorkflow.createVisit(
        { ...input, appointmentId: 'missing-appointment' },
        appointment.doctorId,
      ),
    ).rejects.toThrow('الموعد غير موجود');
    await expect(
      clinicWorkflow.createVisit({ ...input, patientId: 'missing-patient' }, appointment.doctorId),
    ).rejects.toThrow('الملف الطبي غير موجود');
    await expect(
      clinicWorkflow.createVisit({ ...input, doctorId: 'missing-doctor' }, 'missing-doctor'),
    ).rejects.toThrow('الطبيب غير موجود');

    const cancelled = await createAppointment();
    await appointmentsApi.cancel(cancelled.id);
    await expect(
      clinicWorkflow.createVisit(
        {
          appointmentId: cancelled.id,
          patientId: cancelled.patientId,
          doctorId: cancelled.doctorId,
        },
        cancelled.doctorId,
      ),
    ).rejects.toThrow('قبل بدء الكشف');
  }, 20000);

  it('updates a draft only for its owning doctor and completes its appointment', async () => {
    const appointment = await createAppointment({ date: todayDate() });
    await startConsultation(appointment);
    const visit = await clinicWorkflow.createVisit(
      {
        appointmentId: appointment.id,
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
      },
      appointment.doctorId,
    );
    await expect(
      clinicWorkflow.updateVisit(visit.id, { clinicalNotes: 'غير مصرح' }, 'dr_2'),
    ).rejects.toThrow('طبيب آخر');
    const updated = await clinicWorkflow.updateVisit(
      visit.id,
      { clinicalNotes: 'توصية بالراحة', diagnoses: ['إجهاد'] },
      appointment.doctorId,
    );
    expect(updated.clinicalNotes).toBe('توصية بالراحة');
    expect(updated.diagnoses[0].name).toBe('إجهاد');

    const completed = await clinicWorkflow.completeVisit(visit.id, appointment.doctorId);
    expect(completed.status).toBe('completed');
    expect((await appointmentsApi.getById(appointment.id)).status).toBe(
      APPOINTMENT_STATUS.COMPLETED,
    );
    await expect(clinicWorkflow.completeVisit(visit.id, appointment.doctorId)).rejects.toThrow();
    await expect(
      clinicWorkflow.updateVisit(
        visit.id,
        { clinicalNotes: 'تعديل بعد الإكمال' },
        appointment.doctorId,
      ),
    ).rejects.toThrow();
  }, 20000);

  it('scopes patient and doctor visit queries and sorts patient history newest first', async () => {
    const olderAppointment = await createAppointment({ date: todayDate() });
    await startConsultation(olderAppointment);
    const older = await clinicWorkflow.createVisit(
      {
        appointmentId: olderAppointment.id,
        patientId: 'pt_1',
        doctorId: 'dr_1',
        visitDate: '2022-03-01',
        diagnoses: ['تشخيص أقدم'],
      },
      'dr_1',
    );
    await clinicWorkflow.completeVisit(older.id, 'dr_1');
    const newerAppointment = await createAppointment({ date: todayDate() });
    await startConsultation(newerAppointment);
    const newer = await clinicWorkflow.createVisit(
      {
        appointmentId: newerAppointment.id,
        patientId: 'pt_1',
        doctorId: 'dr_1',
        visitDate: '2024-06-15',
        diagnoses: ['تشخيص أحدث'],
      },
      'dr_1',
    );
    await clinicWorkflow.completeVisit(newer.id, 'dr_1');

    const history = await clinicWorkflow.getVisitsByPatientId('pt_1', 'pt_1');
    expect(history.findIndex((visit) => visit.id === newer.id)).toBeLessThan(
      history.findIndex((visit) => visit.id === older.id),
    );
    expect(
      (await clinicWorkflow.getVisitsByDoctorId('dr_1', 'dr_1')).map((visit) => visit.id),
    ).toContain(older.id);
    await expect(clinicWorkflow.getVisitsByPatientId('pt_1', 'pt_2')).rejects.toThrow();
    await expect(clinicWorkflow.getVisitsByDoctorId('dr_1', 'dr_2')).rejects.toThrow();
  }, 20000);

  it('rejects completing a visit with empty or whitespace-only diagnosis and validates medication names', async () => {
    const appointment = await createAppointment({ date: todayDate() });
    await startConsultation(appointment);
    const visit = await clinicWorkflow.createVisit(
      {
        appointmentId: appointment.id,
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
      },
      appointment.doctorId,
    );

    await expect(clinicWorkflow.completeVisit(visit.id, appointment.doctorId)).rejects.toThrow(
      'يجب إدخال التشخيص قبل إكمال الزيارة',
    );
    await expect(
      clinicWorkflow.updateVisit(visit.id, { diagnoses: [{ name: '   ' }] }, appointment.doctorId),
    ).rejects.toThrow('يجب إدخال اسم لكل تشخيص.');
    await expect(
      clinicWorkflow.updateVisit(
        visit.id,
        { prescriptions: [{ medication: '   ', dose: '500mg' }] },
        appointment.doctorId,
      ),
    ).rejects.toThrow('يجب إدخال اسم الدواء لكل وصفة.');
    expect((await appointmentsApi.getById(appointment.id)).status).toBe(
      APPOINTMENT_STATUS.IN_CONSULTATION,
    );
  }, 20000);

  it('persists a draft across store reloads without creating a completed visit', async () => {
    const appointment = await createAppointment({ date: todayDate() });
    await startConsultation(appointment);
    const visit = await clinicWorkflow.createVisit(
      {
        appointmentId: appointment.id,
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
      },
      appointment.doctorId,
    );

    await clinicWorkflow.updateVisit(
      visit.id,
      {
        diagnoses: [{ name: '  نزلة برد  ' }],
        prescriptions: [{ medication: '  باراسيتامول  ', dose: '  500 ملغ  ' }],
        clinicalNotes: '  راحة تامة  ',
      },
      appointment.doctorId,
    );

    resetClinicWorkflowStore();
    const restored = await clinicWorkflow.getVisitByAppointmentId(
      appointment.id,
      appointment.doctorId,
    );
    expect(restored).toMatchObject({
      id: visit.id,
      status: 'draft',
      diagnoses: [expect.objectContaining({ name: 'نزلة برد' })],
      prescriptions: [expect.objectContaining({ medication: 'باراسيتامول', dose: '500 ملغ' })],
      clinicalNotes: 'راحة تامة',
    });
    expect((await appointmentsApi.getById(appointment.id)).status).toBe(
      APPOINTMENT_STATUS.IN_CONSULTATION,
    );
    expect(
      await clinicWorkflow.getVisitsByPatientId(appointment.patientId, appointment.patientId),
    ).toEqual([]);
  }, 20000);
});
