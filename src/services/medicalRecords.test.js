import { beforeEach, describe, expect, it, vi } from 'vitest';
import { medicalRecordsApi, validateMedicalRecord } from './medicalRecords.js';

beforeEach(() => localStorage.clear());

describe('medicalRecordsApi', () => {
  const record = { dateOfBirth: '1990-01-01', gender: 'Female', bloodGroup: 'O+' };
  it('creates and retrieves a record by patient ID', async () => {
    await medicalRecordsApi.save('patient-a', record);
    expect(await medicalRecordsApi.getByPatientId('patient-a')).toMatchObject({
      patientId: 'patient-a',
      status: 'complete',
    });
    expect(await medicalRecordsApi.getByPatientId('patient-b')).toBeNull();
  });
  it('stores incomplete information as a draft', async () => {
    expect(validateMedicalRecord({ dateOfBirth: '1990-01-01' }).complete).toBe(false);
    await medicalRecordsApi.save('patient-a', { notes: 'unknown history' }, { draft: true });
    expect(await medicalRecordsApi.getByPatientId('patient-a')).toMatchObject({
      status: 'draft',
      draft: true,
    });
  });
  it('rejects invalid values and corrupt stored data', async () => {
    await expect(medicalRecordsApi.save('patient-a', { height: '400' })).rejects.toMatchObject({
      fieldErrors: { height: expect.any(String) },
    });
    localStorage.setItem('shifaa.patient.medical-records', '{bad');
    await expect(medicalRecordsApi.getByPatientId('patient-a')).rejects.toThrow();
  });
  it('validates Egyptian phones and skips empty emergency phone', () => {
    expect(validateMedicalRecord({ phone: '01012345678', emergencyPhone: '' }).errors).toEqual({});
    expect(validateMedicalRecord({ phone: '123', emergencyPhone: '01112345678' }).errors).toEqual({
      phone: expect.any(String),
    });
  });
  it('reports storage write failures instead of claiming success', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    await expect(medicalRecordsApi.save('patient-a', record)).rejects.toThrow(
      'تعذّر حفظ الملف الطبي',
    );
  });
  it('validates document types before attempting persistence', async () => {
    const invalid = new File(['text'], 'notes.txt', { type: 'text/plain' });
    await expect(medicalRecordsApi.saveDocuments('patient-a', [invalid])).rejects.toThrow(
      'الملفات المسموحة',
    );
  });
});
