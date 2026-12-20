import { describe, expect, it } from 'vitest';
import { appointmentsApi, catalogApi } from './mockApi.js';
import { filterAppointmentsByRange } from '../utils/appointments.js';

/** Local YYYY-MM-DD for today + offset days (mirrors the mock layer). */
function isoDate(offsetDays) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const tomorrow = isoDate(1);

describe('appointmentsApi.create', () => {
  it('rejects bookings in the past', async () => {
    await expect(
      appointmentsApi.create({
        doctorId: 'dr_1',
        patientId: 'test_patient',
        patientName: 'اختبار',
        date: '2000-01-01',
        time: '09:00',
      }),
    ).rejects.toThrow();
  });

  it('creates an appointment with a booking number', async () => {
    const created = await appointmentsApi.create({
      doctorId: 'dr_2',
      patientId: 'test_patient',
      patientName: 'اختبار',
      date: tomorrow,
      time: '11:00',
    });
    expect(created.id).toBeTruthy();
    expect(created.bookingNumber).toBeTruthy();
    expect(created.status).toBe('pending');
  });
});

describe('doctor catalog presentation assets', () => {
  it('keeps a stable, distinct portrait and explicit gender for every demo doctor', async () => {
    const doctors = await catalogApi.listDoctors();
    const photoUrls = doctors.map((doctor) => doctor.photoUrl);
    const genders = Object.fromEntries(doctors.map((doctor) => [doctor.id, doctor.gender]));

    expect(photoUrls).toHaveLength(doctors.length);
    expect(new Set(photoUrls).size).toBe(doctors.length);
    expect(photoUrls.every((photoUrl) => photoUrl.startsWith('https://images.unsplash.com/'))).toBe(
      true,
    );
    expect(genders).toEqual({
      dr_1: 'male',
      dr_2: 'female',
      dr_3: 'male',
      dr_4: 'female',
      dr_5: 'male',
      dr_6: 'female',
      dr_7: 'male',
      dr_8: 'female',
      dr_9: 'female',
      dr_10: 'male',
    });
    expect(doctors.find((doctor) => doctor.id === 'dr_5').photoUrl).toContain(
      'photo-1642975967602-653d378f3b5b',
    );
    expect(doctors.find((doctor) => doctor.id === 'dr_9').photoUrl).toContain(
      'photo-1673865641073-4479f93a7776',
    );
    const profile = await catalogApi.getDoctorById('dr_1');
    expect(profile.photoUrl).toBe(doctors.find((doctor) => doctor.id === 'dr_1').photoUrl);
  });
});

describe('reception appointment date ranges', () => {
  it('shows a same-day manual booking in today and all, but not upcoming', async () => {
    const today = isoDate(0);
    await appointmentsApi.create({
      doctorId: 'dr_10',
      patientId: 'walkin',
      patientName: 'حجز استقبال اليوم',
      date: today,
      time: '23:57',
    });

    const allAppointments = await appointmentsApi.list();
    expect(filterAppointmentsByRange(allAppointments, 'today', today)).toContainEqual(
      expect.objectContaining({ patientName: 'حجز استقبال اليوم', date: today }),
    );
    expect(filterAppointmentsByRange(allAppointments, 'upcoming', today)).not.toContainEqual(
      expect.objectContaining({ patientName: 'حجز استقبال اليوم' }),
    );
    expect(filterAppointmentsByRange(allAppointments, 'all', today)).toContainEqual(
      expect.objectContaining({ patientName: 'حجز استقبال اليوم' }),
    );
  });

  it('shows a future manual booking in upcoming and all, but not today', async () => {
    const today = isoDate(0);
    const tomorrow = isoDate(1);
    await appointmentsApi.create({
      doctorId: 'dr_10',
      patientId: 'walkin',
      patientName: 'حجز استقبال قادم',
      date: tomorrow,
      time: '23:58',
    });

    const allAppointments = await appointmentsApi.list();
    expect(filterAppointmentsByRange(allAppointments, 'upcoming', today)).toContainEqual(
      expect.objectContaining({ patientName: 'حجز استقبال قادم', date: tomorrow }),
    );
    expect(filterAppointmentsByRange(allAppointments, 'today', today)).not.toContainEqual(
      expect.objectContaining({ patientName: 'حجز استقبال قادم' }),
    );
    expect(filterAppointmentsByRange(allAppointments, 'all', today)).toContainEqual(
      expect.objectContaining({ patientName: 'حجز استقبال قادم' }),
    );
  });
});

describe('appointmentsApi.update — schedule integrity', () => {
  it('prevents double booking and moves the slot reservation on reschedule', async () => {
    const created = await appointmentsApi.create({
      doctorId: 'dr_1',
      patientId: 'test_patient',
      patientName: 'مريض مزدوج',
      date: tomorrow,
      time: '09:00',
    });

    // Same doctor/date/time must be rejected.
    await expect(
      appointmentsApi.create({
        doctorId: 'dr_1',
        patientId: 'test_patient_2',
        patientName: 'مريض آخر',
        date: tomorrow,
        time: '09:00',
      }),
    ).rejects.toThrow();

    // Reschedule to another free slot for the same doctor.
    const updated = await appointmentsApi.update(created.id, { date: tomorrow, time: '09:30' });
    expect(updated.time).toBe('09:30');

    // The old slot is released and the new slot is now taken.
    const availability = await catalogApi.listDoctorAvailability('dr_1');
    const tomorrowSlots = availability.filter((slot) => slot.date === tomorrow);
    expect(tomorrowSlots.some((slot) => slot.startTime === '09:00')).toBe(true);
    expect(tomorrowSlots.some((slot) => slot.startTime === '09:30')).toBe(false);
  });

  it('throws when the appointment does not exist', async () => {
    await expect(appointmentsApi.update('does-not-exist', { time: '10:00' })).rejects.toThrow();
  });
});

describe('appointmentsApi.cancel', () => {
  it('marks the appointment as cancelled', async () => {
    const created = await appointmentsApi.create({
      doctorId: 'dr_3',
      patientId: 'test_patient',
      patientName: 'مريض للإلغاء',
      date: tomorrow,
      time: '10:00',
    });
    const cancelled = await appointmentsApi.cancel(created.id);
    expect(cancelled.status).toBe('cancelled');
  });

  it('rejects cancelling an already cancelled appointment', async () => {
    const created = await appointmentsApi.create({
      doctorId: 'dr_4',
      patientId: 'test_patient',
      patientName: 'مريض للإلغاء مرتين',
      date: tomorrow,
      time: '10:00',
    });
    await appointmentsApi.cancel(created.id);
    await expect(appointmentsApi.cancel(created.id)).rejects.toThrow();
  });
});

describe('appointmentsApi status transitions', () => {
  it('does not allow a completed appointment to be rescheduled or cancelled', async () => {
    await expect(
      appointmentsApi.update('ap_2', { date: tomorrow, time: '11:30' }),
    ).rejects.toThrow();
    await expect(appointmentsApi.cancel('ap_2')).rejects.toThrow();
  });

  it('does not allow a cancelled appointment to be reopened as completed', async () => {
    await expect(appointmentsApi.update('ap_3', { status: 'completed' })).rejects.toThrow();
  });
});

describe('appointmentsApi — reference uniqueness & slot lifecycle', () => {
  it('issues a unique booking reference for every appointment', async () => {
    const first = await appointmentsApi.create({
      doctorId: 'dr_5',
      patientId: 'test_patient',
      patientName: 'مريض أول',
      date: tomorrow,
      time: '09:00',
    });
    const second = await appointmentsApi.create({
      doctorId: 'dr_5',
      patientId: 'test_patient',
      patientName: 'مريض ثانٍ',
      date: tomorrow,
      time: '09:30',
    });

    expect(first.bookingNumber).not.toBe(second.bookingNumber);
  });

  it('hides a booked slot, rejects the conflict, and frees the slot on cancel', async () => {
    const slotTaken = (list) =>
      list.some((slot) => slot.date === tomorrow && slot.startTime === '09:00');

    const before = await catalogApi.listDoctorAvailability('dr_7');
    expect(slotTaken(before)).toBe(true);

    const created = await appointmentsApi.create({
      doctorId: 'dr_7',
      patientId: 'test_patient',
      patientName: 'مريض الإتاحة',
      date: tomorrow,
      time: '09:00',
    });

    // The slot is no longer offered and a second booking on it is rejected.
    expect(slotTaken(await catalogApi.listDoctorAvailability('dr_7'))).toBe(false);
    await expect(
      appointmentsApi.create({
        doctorId: 'dr_7',
        patientId: 'test_patient_2',
        patientName: 'مريض متعارض',
        date: tomorrow,
        time: '09:00',
      }),
    ).rejects.toThrow();

    // Cancelling releases the slot so it can be booked again.
    await appointmentsApi.cancel(created.id);
    expect(slotTaken(await catalogApi.listDoctorAvailability('dr_7'))).toBe(true);

    const rebooked = await appointmentsApi.create({
      doctorId: 'dr_7',
      patientId: 'test_patient_2',
      patientName: 'مريض متعارض',
      date: tomorrow,
      time: '09:00',
    });
    expect(rebooked.status).toBe('pending');
  });
});
