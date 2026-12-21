import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storageKey = 'shifaa.clinic.appointments';
const qrReference = /^apqr_v1_[a-f0-9]{64}$/;

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function loadApi() {
  return import('./mockApi.js');
}

function dateAfter(days = 20) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

async function createAppointment(api, overrides = {}) {
  return api.appointmentsApi.create({
    patientId: 'pt_1',
    patientName: 'مريض حفظ محلي',
    doctorId: 'dr_1',
    date: dateAfter(),
    time: '09:30',
    ...overrides,
  });
}

describe('appointment local persistence', () => {
  it('seeds existing demo appointments once and does not duplicate them after reload', async () => {
    const firstApi = await loadApi();
    const first = await firstApi.appointmentsApi.list();
    const persisted = JSON.parse(localStorage.getItem(storageKey));

    expect(first).toHaveLength(3);
    expect(first.every((appointment) => qrReference.test(appointment.appointmentQrReference))).toBe(
      true,
    );
    expect(new Set(first.map((appointment) => appointment.appointmentQrReference)).size).toBe(3);
    expect(persisted).toMatchObject({ version: 1, appointments: expect.any(Array) });
    expect(persisted.appointments).toHaveLength(3);

    vi.resetModules();
    const reloadedApi = await loadApi();
    expect(await reloadedApi.appointmentsApi.list()).toHaveLength(3);
  });

  it('restores created appointments with stable IDs and booking numbers', async () => {
    const api = await loadApi();
    const created = await createAppointment(api);

    vi.resetModules();
    const reloadedApi = await loadApi();
    await expect(reloadedApi.appointmentsApi.getById(created.id)).resolves.toMatchObject({
      id: created.id,
      bookingNumber: created.bookingNumber,
      patientId: 'pt_1',
      appointmentQrReference: created.appointmentQrReference,
    });
  });

  it('migrates a legacy record missing its QR reference and preserves existing references', async () => {
    const initialApi = await loadApi();
    const existing = await initialApi.appointmentsApi.list();
    const originalReference = existing[1].appointmentQrReference;
    const legacyRecords = existing.map((appointment, index) =>
      index === 0
        ? Object.fromEntries(
            Object.entries(appointment).filter(([key]) => key !== 'appointmentQrReference'),
          )
        : appointment,
    );
    localStorage.setItem(storageKey, JSON.stringify({ version: 1, appointments: legacyRecords }));

    vi.resetModules();
    const migratedApi = await loadApi();
    const migrated = await migratedApi.appointmentsApi.list();
    expect(migrated).toHaveLength(3);
    expect(migrated[0].appointmentQrReference).toMatch(qrReference);
    expect(migrated[0].appointmentQrReference).not.toBe(existing[0].appointmentQrReference);
    expect(migrated[1].appointmentQrReference).toBe(originalReference);
    expect(JSON.parse(localStorage.getItem(storageKey)).version).toBe(1);
  });

  it('does not overwrite legacy data when secure QR reference generation is unavailable', async () => {
    const initialApi = await loadApi();
    const appointments = await initialApi.appointmentsApi.list();
    const legacy = appointments.map((appointment, index) =>
      index === 0
        ? Object.fromEntries(
            Object.entries(appointment).filter(([key]) => key !== 'appointmentQrReference'),
          )
        : appointment,
    );
    const legacyStore = JSON.stringify({ version: 1, appointments: legacy, walkInPatients: [] });
    localStorage.setItem(storageKey, legacyStore);
    vi.stubGlobal('crypto', undefined);
    vi.resetModules();
    const reloadedApi = await loadApi();

    await expect(reloadedApi.appointmentsApi.list()).rejects.toThrow();
    expect(localStorage.getItem(storageKey)).toBe(legacyStore);
  });

  it('looks up exactly one appointment by QR reference and rejects malformed or unknown values', async () => {
    const api = await loadApi();
    const appointment = (await api.appointmentsApi.list())[0];
    await expect(
      api.appointmentsApi.getByQrReference(appointment.appointmentQrReference),
    ).resolves.toMatchObject({
      id: appointment.id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
    });
    await expect(api.appointmentsApi.getByQrReference('not-a-qr')).rejects.toThrow('غير صالح');
    await expect(api.appointmentsApi.getByQrReference(`apqr_v1_${'0'.repeat(64)}`)).rejects.toThrow(
      'لم يتم العثور',
    );
  });

  it('rejects duplicate stored QR references without replacing appointment data', async () => {
    const api = await loadApi();
    const appointments = await api.appointmentsApi.list();
    appointments[1].appointmentQrReference = appointments[0].appointmentQrReference;
    const duplicatedStore = JSON.stringify({ version: 1, appointments, walkInPatients: [] });
    localStorage.setItem(storageKey, duplicatedStore);

    vi.resetModules();
    const reloadedApi = await loadApi();
    await expect(reloadedApi.appointmentsApi.list()).rejects.toThrow();
    expect(localStorage.getItem(storageKey)).toBe(duplicatedStore);
  });

  it('persists reschedules, status transitions, and cancellation across reloads', async () => {
    const api = await loadApi();
    const created = await createAppointment(api, { time: '09:30' });
    const rescheduled = await api.appointmentsApi.update(created.id, {
      date: dateAfter(21),
      time: '10:00',
    });
    await api.appointmentsApi.update(rescheduled.id, { status: 'confirmed' });
    await api.appointmentsApi.cancel(rescheduled.id);

    vi.resetModules();
    const reloadedApi = await loadApi();
    await expect(reloadedApi.appointmentsApi.getById(created.id)).resolves.toMatchObject({
      date: dateAfter(21),
      time: '10:00',
      status: 'cancelled',
      appointmentQrReference: created.appointmentQrReference,
    });
  });

  it('keeps a reference stable through doctor reassignment and ignores update attempts to replace it', async () => {
    const api = await loadApi();
    const [doctorOneSlots, doctorTwoSlots] = await Promise.all([
      api.catalogApi.listDoctorAvailability('dr_1'),
      api.catalogApi.listDoctorAvailability('dr_2'),
    ]);
    const availableForBoth = doctorOneSlots.find((slot) =>
      doctorTwoSlots.some(
        (candidate) => candidate.date === slot.date && candidate.startTime === slot.startTime,
      ),
    );
    expect(availableForBoth).toBeTruthy();
    const appointment = await createAppointment(api, {
      patientId: 'persistence_reassign_patient',
      date: availableForBoth.date,
      time: availableForBoth.startTime,
    });
    const updated = await api.appointmentsApi.update(appointment.id, {
      appointmentQrReference: `apqr_v1_${'f'.repeat(64)}`,
    });
    const reassigned = await api.appointmentsApi.reassignDoctor(updated.id, 'dr_2');

    expect(reassigned.appointmentQrReference).toBe(appointment.appointmentQrReference);
    vi.resetModules();
    const reloadedApi = await loadApi();
    await expect(
      reloadedApi.appointmentsApi.getByQrReference(appointment.appointmentQrReference),
    ).resolves.toMatchObject({ id: appointment.id, doctorId: 'dr_2' });
  });

  it('persists reception check-in state and its patient relationship', async () => {
    const api = await loadApi();
    const appointment = await createAppointment(api, {
      patientId: 'pt_2',
      date: (() => {
        const date = new Date();
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
          date.getDate(),
        ).padStart(2, '0')}`;
      })(),
    });
    const workflowModule = await import('./clinicWorkflow.js');
    await workflowModule.clinicWorkflow.checkIn(appointment.id, appointment.patientId);

    vi.resetModules();
    const reloadedApi = await loadApi();
    await expect(reloadedApi.appointmentsApi.getById(appointment.id)).resolves.toMatchObject({
      patientId: 'pt_2',
      status: 'checked_in',
    });
  });

  it('rejects corrupt persisted content without replacing it with seeds', async () => {
    const corrupt = '{not valid json';
    localStorage.setItem(storageKey, corrupt);
    const api = await loadApi();

    await expect(api.appointmentsApi.list()).rejects.toThrow();
    expect(localStorage.getItem(storageKey)).toBe(corrupt);
  });

  it('reports storage write failures and leaves the in-memory appointment unchanged', async () => {
    const api = await loadApi();
    const created = await createAppointment(api);
    const original = localStorage.getItem(storageKey);
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => {
      if (key === storageKey) throw new DOMException('Storage full', 'QuotaExceededError');
      return localStorage.__proto__.__proto__.setItem.call(localStorage, key, value);
    });

    await expect(api.appointmentsApi.update(created.id, { status: 'confirmed' })).rejects.toThrow();
    expect(localStorage.getItem(storageKey)).toBe(original);
    await expect(api.appointmentsApi.getById(created.id)).resolves.toMatchObject({
      status: 'pending',
    });
    setItem.mockRestore();
  });
});
