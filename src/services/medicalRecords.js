import { storage } from '../utils/storage.js';
import { isValidEgyptianMobile } from '../utils/phone.js';
const KEY = 'shifaa.patient.medical-records';
const DB_NAME = 'shifaa-medical-documents';
const STORE = 'documents';
const ALLOWED = new Set(['application/pdf', 'image/jpeg', 'image/png']);
export const MAX_DOCUMENT_SIZE = 5 * 1024 * 1024;
export function validateMedicalRecord(record) {
  const errors = {};
  if (record.dateOfBirth && new Date(record.dateOfBirth) >= new Date())
    errors.dateOfBirth = 'تاريخ الميلاد يجب أن يكون في الماضي.';
  if (
    record.height &&
    (!Number.isFinite(Number(record.height)) ||
      Number(record.height) < 20 ||
      Number(record.height) > 250)
  )
    errors.height = 'أدخل طولاً بين 20 و250 سم.';
  if (
    record.weight &&
    (!Number.isFinite(Number(record.weight)) ||
      Number(record.weight) < 1 ||
      Number(record.weight) > 500)
  )
    errors.weight = 'أدخل وزناً بين 1 و500 كغ.';
  if (record.phone && !isValidEgyptianMobile(record.phone))
    errors.phone = 'أدخل رقم هاتف مصري صحيحاً.';
  if (record.emergencyPhone && !isValidEgyptianMobile(record.emergencyPhone))
    errors.emergencyPhone = 'أدخل رقم هاتف طوارئ مصري صحيحاً.';
  const required = ['dateOfBirth', 'gender', 'bloodGroup'];
  const complete = required.every((key) => String(record[key] || '').trim());
  return { errors, complete };
}
function readAll() {
  try {
    const value = JSON.parse(storage.get(KEY) || '{}');
    if (!value || Array.isArray(value) || typeof value !== 'object')
      throw new Error('Invalid records');
    return value;
  } catch (error) {
    if (storage.get(KEY)) throw new Error(`تعذّر قراءة السجلات الطبية: ${error.message}`);
    return {};
  }
}
function openDb() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('IndexedDB غير متاح في هذا المتصفح.'));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE))
        request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error || new Error('تعذّر فتح تخزين المرفقات.'));
  });
}
export const medicalRecordsApi = {
  async getByPatientId(patientId) {
    if (!patientId) throw new Error('Patient ID is required.');
    return readAll()[patientId] ?? null;
  },
  async save(patientId, record, { draft = false } = {}) {
    if (!patientId) throw new Error('Patient ID is required.');
    const validation = validateMedicalRecord(record);
    if (Object.keys(validation.errors).length) {
      const error = new Error('تحقق من الحقول الموضحة.');
      error.fieldErrors = validation.errors;
      throw error;
    }
    const all = readAll();
    const next = {
      ...record,
      patientId,
      status: validation.complete ? 'complete' : 'draft',
      draft: Boolean(draft || !validation.complete),
      updatedAt: new Date().toISOString(),
    };
    all[patientId] = next;
    if (!storage.set(KEY, JSON.stringify(all)))
      throw new Error('تعذّر حفظ الملف الطبي في هذا المتصفح.');
    return next;
  },
  async saveDocuments(patientId, files) {
    if (!patientId) throw new Error('Patient ID is required.');
    const invalid = files.find((file) => !ALLOWED.has(file.type) || file.size > MAX_DOCUMENT_SIZE);
    if (invalid)
      throw new Error('الملفات المسموحة PDF أو JPG أو PNG وبحد أقصى 5 ميغابايت لكل ملف.');
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const docs = [];
      files.forEach((file) => {
        const id = `${patientId}:${crypto.randomUUID()}`;
        store.put({ id, patientId, name: file.name, type: file.type, size: file.size, blob: file });
        docs.push({ id, patientId, name: file.name, type: file.type, size: file.size });
      });
      tx.oncomplete = () => resolve(docs);
      tx.onerror = () => reject(tx.error || new Error('تعذّر حفظ المرفقات.'));
      tx.onabort = () => reject(tx.error || new Error('تم إلغاء حفظ المرفقات.'));
    });
  },
  async getDocument(patientId, id) {
    if (!id?.startsWith(`${patientId}:`)) throw new Error('غير مصرح بقراءة هذا المرفق.');
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE);
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve(req.result?.patientId === patientId ? req.result : null);
      req.onerror = () => reject(req.error);
    });
  },
  async deleteDocuments(patientId, ids) {
    const ownedIds = ids.filter((id) => id?.startsWith(`${patientId}:`));
    if (!ownedIds.length) return;
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      ownedIds.forEach((id) => store.delete(id));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('تعذّر حذف المرفقات.'));
      tx.onabort = () => reject(tx.error || new Error('تم إلغاء حذف المرفقات.'));
    });
  },
};
