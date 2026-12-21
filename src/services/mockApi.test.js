import { describe, expect, it } from 'vitest';
import { appointmentsApi, catalogApi, findPatientsByPhone } from './mockApi.js';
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

describe('manual patient phone matching', () => {
  it('finds zero, one, or multiple normalized phone matches', () => {
    const records = [
      { id: 'pt_a', name: 'أحمد', phone: '010 1234 5678' },
      { id: 'pt_b', name: 'ابن أحمد', phone: '+20 10 1234 5678' },
    ];

    expect(findPatientsByPhone('01234567890', records)).toEqual([]);
    expect(findPatientsByPhone('٠١٠-١٢٣٤-٥٦٧٨', [records[0]])).toEqual([records[0]]);
    expect(findPatientsByPhone('00201012345678', records)).toEqual(records);
  });

  it('uses an explicitly supplied patient ID instead of walk-in matching', async () => {
    const created = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'اختيار صريح',
      patientPhone: '01012345678',
      doctorId: 'dr_2',
      date: tomorrow,
      time: '09:00',
    });

    expect(created.patientId).toBe('pt_1');
  });

  it('creates a distinct walk-in patient with the same phone when createNewPatient is true', async () => {
    const sharedPhone = '01299887766';
    const available = await catalogApi.listDoctorAvailability('dr_2', { days: 14 });
    expect(available.length).toBeGreaterThanOrEqual(2);
    const [firstSlot, secondSlot] = available;
    const first = await appointmentsApi.create({
      patientId: 'walkin',
      patientName: 'أحمد الأب',
      patientPhone: sharedPhone,
      doctorId: 'dr_2',
      date: firstSlot.date,
      time: firstSlot.startTime,
    });
    const second = await appointmentsApi.create({
      patientId: 'walkin',
      createNewPatient: true,
      patientName: 'محمد الابن',
      patientPhone: sharedPhone,
      doctorId: 'dr_2',
      date: secondSlot.date,
      time: secondSlot.startTime,
    });

    expect(second.patientId).not.toBe(first.patientId);
    const matches = await appointmentsApi.findPatientsByPhone(`+20${sharedPhone.slice(1)}`);
    expect(matches.map((item) => item.id)).toEqual(
      expect.arrayContaining([first.patientId, second.patientId]),
    );
  });
});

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
      patientId: 'slot_lifecycle_patient_1',
      patientName: 'اختبار',
      date: tomorrow,
      time: '11:00',
    });
    expect(created.id).toBeTruthy();
    expect(created.bookingNumber).toBeTruthy();
    expect(created.status).toBe('pending');
  });

  it('rejects impossible calendar dates and invalid times at the service boundary', async () => {
    await expect(
      appointmentsApi.create({
        doctorId: 'dr_1',
        patientId: 'test_patient',
        patientName: 'اختبار',
        date: '2026-99-99',
        time: '09:30',
      }),
    ).rejects.toThrow();
    await expect(
      appointmentsApi.create({
        doctorId: 'dr_1',
        patientId: 'test_patient',
        patientName: 'اختبار',
        date: tomorrow,
        time: '99:99',
      }),
    ).rejects.toThrow();
  });

  it('rejects a time outside the assigned doctor schedule', async () => {
    await expect(
      appointmentsApi.create({
        doctorId: 'dr_1',
        patientId: 'test_patient',
        patientName: 'اختبار',
        date: tomorrow,
        time: '18:00',
      }),
    ).rejects.toThrow('جدول الطبيب');
  });
});

describe('doctor catalog presentation assets', () => {
  it('keeps stable local portraits and explicit gender for every demo doctor', async () => {
    const doctors = await catalogApi.listDoctors();
    const photoUrls = doctors.map((doctor) => doctor.photoUrl);
    const genders = Object.fromEntries(doctors.map((doctor) => [doctor.id, doctor.gender]));

    expect(photoUrls).toHaveLength(doctors.length);
    expect(new Set(photoUrls).size).toBe(9);
    expect(
      photoUrls.every((photoUrl) => /^\/images\/doctors\/doctor-\d{2}\.webp$/.test(photoUrl)),
    ).toBe(true);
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
    expect(doctors.find((doctor) => doctor.id === 'dr_5').photoUrl).toBe(
      '/images/doctors/doctor-05.webp',
    );
    expect(doctors.find((doctor) => doctor.id === 'dr_9').photoUrl).toBe(
      '/images/doctors/doctor-02.webp',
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
      time: '09:30',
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
      time: '09:30',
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
        patientId: 'slot_lifecycle_patient_2',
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
  it('rejects cancellation when the patient actor does not own the appointment', async () => {
    const created = await appointmentsApi.create({
      doctorId: 'dr_3',
      patientId: 'owner_patient',
      patientName: 'صاحب الموعد',
      date: tomorrow,
      time: '10:30',
    });

    await expect(
      appointmentsApi.cancel(created.id, { actorPatientId: 'other_patient' }),
    ).rejects.toThrow();
    expect((await appointmentsApi.getById(created.id)).status).toBe('pending');
  });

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

describe('appointmentsApi.reassignDoctor', () => {
  it('rejects reassignment when the target doctor has a conflicting booking', async () => {
    appointmentsApi.refresh();
    const [targetSlots, sourceSlots] = await Promise.all([
      catalogApi.listDoctorAvailability('dr_2'),
      catalogApi.listDoctorAvailability('dr_1'),
    ]);
    const sharedSlot = sourceSlots.find(
      (slot) =>
        slot.available &&
        targetSlots.some(
          (candidate) =>
            candidate.available &&
            candidate.date === slot.date &&
            candidate.startTime === slot.startTime,
        ),
    );
    expect(sharedSlot).toBeTruthy();
    const target = await appointmentsApi.create({
      doctorId: 'dr_2',
      patientId: 'target_patient',
      patientName: 'حجز الطبيب الهدف',
      date: sharedSlot.date,
      time: sharedSlot.startTime,
    });
    const source = await appointmentsApi.create({
      doctorId: 'dr_1',
      patientId: 'source_patient',
      patientName: 'حجز النقل',
      date: sharedSlot.date,
      time: sharedSlot.startTime,
    });

    await expect(appointmentsApi.reassignDoctor(source.id, 'dr_2')).rejects.toThrow('محجوز');
    expect((await appointmentsApi.getById(source.id)).doctorId).toBe('dr_1');
    expect(target.doctorId).toBe('dr_2');
  });
});

describe('appointmentsApi status transitions', () => {
  it('does not allow a completed appointment to be rescheduled or cancelled', async () => {
    await expect(
      appointmentsApi.update('ap_2', { date: tomorrow, time: '11:30' }),
    ).rejects.toThrow();
    await expect(appointmentsApi.cancel('ap_2')).rejects.toThrow();
  });

  it('does not allow a cancelled appointment to be reopened and reports Arabic status labels', async () => {
    await expect(appointmentsApi.update('ap_3', { status: 'confirmed' })).rejects.toThrow(
      'لا يمكن نقل حالة الموعد من أُلغي إلى مؤكد.',
    );
    await expect(appointmentsApi.update('ap_3', { status: 'completed' })).rejects.toThrow(
      'لا يمكن نقل حالة الموعد من أُلغي إلى تم الكشف.',
    );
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
      patientId: 'test_patient_2',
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
      patientId: 'slot_lifecycle_patient_1',
      patientName: 'مريض الإتاحة',
      date: tomorrow,
      time: '09:00',
    });

    // The slot is no longer offered and a second booking on it is rejected.
    expect(slotTaken(await catalogApi.listDoctorAvailability('dr_7'))).toBe(false);
    await expect(
      appointmentsApi.create({
        doctorId: 'dr_7',
        patientId: 'slot_lifecycle_patient_2',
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
      patientId: 'slot_lifecycle_patient_2',
      patientName: 'مريض متعارض',
      date: tomorrow,
      time: '09:00',
    });
    expect(rebooked.status).toBe('pending');
  });

  it('computes doctorCount from actual doctors for every specialty and searches Arabic variants', async () => {
    const [specialties, allDoctors] = await Promise.all([
      catalogApi.listSpecialties(),
      catalogApi.listDoctors(),
    ]);
    for (const specialty of specialties) {
      const actualCount = allDoctors.filter((doctor) => doctor.specialtyId === specialty.id).length;
      expect(specialty.doctorCount).toBe(actualCount);
    }
    const internal = specialties.find((specialty) => specialty.id === 'sp_internal');
    expect(internal.doctorCount).toBe(2);

    const cardioResults = await catalogApi.listSpecialties({ search: 'قلب' });
    expect(cardioResults.map((specialty) => specialty.id)).toContain('sp_cardio');
    const internalResults = await catalogApi.listSpecialties({ search: 'باطنه' });
    expect(internalResults.map((specialty) => specialty.id)).toContain('sp_internal');
  });
});
