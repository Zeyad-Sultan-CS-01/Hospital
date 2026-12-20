import { storage } from '../utils/storage.js';
const KEY = 'shifaa.patient.medical-records';
function readAll() {
  try {
    const value = JSON.parse(storage.get(KEY) || '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}
export const medicalRecordsApi = {
  async getByPatientId(patientId) {
    return readAll()[patientId] ?? null;
  },
  async save(patientId, record) {
    if (!patientId) throw new Error('Patient ID is required.');
    const all = readAll();
    const next = { ...record, patientId, updatedAt: new Date().toISOString() };
    all[patientId] = next;
    if (!storage.set(KEY, JSON.stringify(all)))
      throw new Error('تعذّر حفظ الملف الطبي في هذا المتصفح.');
    return next;
  },
};
