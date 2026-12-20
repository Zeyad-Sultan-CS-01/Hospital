import { useEffect, useState } from 'react';
import { appointmentsApi } from '../services/mockApi.js';
import { medicalRecordsApi } from '../services/medicalRecords.js';
import { useAuth } from '../hooks/useAuth.js';
import { useAuthPreferences } from '../hooks/useAuthPreferences.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';
import AppointmentCard from '../components/appointments/AppointmentCard.jsx';

const EMPTY = {
  dateOfBirth: '',
  gender: '',
  bloodGroup: '',
  height: '',
  weight: '',
  address: '',
  phone: '',
  chronicDiseases: '',
  previousIllnesses: '',
  surgeries: '',
  allergies: '',
  medicationAllergies: '',
  medications: '',
  hospitalizations: '',
  familyHistory: '',
  emergencyName: '',
  emergencyRelationship: '',
  emergencyPhone: '',
  notes: '',
  documents: [],
};
export default function MedicalRecordPage() {
  const { user } = useAuth();
  const { language } = useAuthPreferences();
  const { showToast } = useToast();
  const en = language === 'en';
  const t = (ar, english) => (en ? english : ar);
  useDocumentTitle(t('ملفي الطبي', 'My medical record'));
  const [record, setRecord] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    let active = true;
    medicalRecordsApi
      .getByPatientId(user.id)
      .then((value) => {
        if (active) {
          setRecord(value);
          setForm({ ...EMPTY, ...value, phone: value?.phone || user.phone || '' });
        }
      })
      .catch(() => {
        if (active) setError(t('تعذّر تحميل الملف الطبي.', 'Could not load the medical record.'));
      });
    appointmentsApi
      .list({ patientId: user.id })
      .then((items) => {
        if (active) setHistory(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user.id, user.phone, en]);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const saved = await medicalRecordsApi.save(user.id, { ...form, name: user.name });
      setRecord(saved);
      setForm({ ...EMPTY, ...saved });
      setEditing(false);
      showToast(t('تم حفظ الملف الطبي.', 'Medical record saved.'), 'success');
    } catch (err) {
      setError(err.message || t('تعذّر حفظ الملف.', 'Could not save record.'));
    } finally {
      setBusy(false);
    }
  };
  const upload = (files) => {
    const accepted = [...files];
    if (
      accepted.some(
        (file) =>
          !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) ||
          file.size > 5 * 1024 * 1024,
      )
    ) {
      setError(
        t(
          'الملفات المسموحة PDF أو JPG أو PNG وبحد أقصى 5 ميغابايت لكل ملف.',
          'Use PDF, JPG, or PNG files up to 5 MB each.',
        ),
      );
      return;
    }
    update('documents', [
      ...form.documents,
      ...accepted.map((file) => ({ name: file.name, type: file.type, size: file.size })),
    ]);
  };
  const field = (label, key, options = {}) => (
    <label className="field" key={key}>
      <span>
        {label}
        {options.required ? ' *' : ''}
      </span>
      {options.select ? (
        <select value={form[key] || ''} onChange={(e) => update(key, e.target.value)}>
          <option value="">{t('اختر', 'Choose')}</option>
          {options.select.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      ) : options.textarea ? (
        <textarea rows="3" value={form[key] || ''} onChange={(e) => update(key, e.target.value)} />
      ) : (
        <input
          type={options.type || 'text'}
          value={form[key] || ''}
          onChange={(e) => update(key, e.target.value)}
          min={options.min}
          max={options.max}
        />
      )}
    </label>
  );
  const section = (title, children) => (
    <section className="card medical-form__section">
      <h2>{title}</h2>
      <div className="grid grid--2">{children}</div>
    </section>
  );
  return (
    <div className="page">
      <header className="page-header">
        <h1>{t('ملفي الطبي', 'My medical record')}</h1>
        <p>
          {record
            ? t('حالة الملف: محفوظ', 'Record status: saved')
            : t('الملف الطبي غير مكتمل', 'Medical record incomplete')}
        </p>
      </header>
      {!record && !editing && !dismissed && (
        <section className="card">
          <h2>{t('مرحباً بك في شفاء', 'Welcome to Shifaa')}</h2>
          <p>
            {t(
              'أكمل معلوماتك الطبية لتسهيل متابعة رعايتك الصحية.',
              'Complete your medical information to support your care.',
            )}
          </p>
          <button className="btn btn--primary" onClick={() => setEditing(true)}>
            {t('إنشاء ملفي الطبي', 'Create my medical record')}
          </button>
          <button className="btn btn--ghost" onClick={() => setDismissed(true)}>
            {t('لاحقاً', 'Skip for now')}
          </button>
        </section>
      )}
      {!record && dismissed && !editing && (
        <button className="btn btn--primary" onClick={() => setEditing(true)}>
          {t('إنشاء ملفي الطبي', 'Create my medical record')}
        </button>
      )}
      {record && !editing && (
        <>
          <section className="card record">
            <h2>{record.name || user.name}</h2>
            <p>
              {t(
                'حالة الملف: مكتمل جزئياً أو كلياً حسب المعلومات المحفوظة.',
                'Record saved. You can continue updating it anytime.',
              )}
            </p>
            <dl className="record__list">
              {Object.entries(record)
                .filter(
                  ([key, value]) => !['patientId', 'updatedAt', 'documents'].includes(key) && value,
                )
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{String(value)}</dd>
                  </div>
                ))}
            </dl>
            <button className="btn btn--primary" onClick={() => setEditing(true)}>
              {t('تعديل الملف الطبي', 'Edit medical record')}
            </button>
          </section>
        </>
      )}
      {editing && (
        <div className="medical-form">
          {section(
            t('المعلومات الشخصية', 'Personal information'),
            <>
              {field(t('الاسم الكامل', 'Full name'), 'name')}
              {field(t('تاريخ الميلاد', 'Date of birth'), 'dateOfBirth', { type: 'date' })}
              {field(t('الجنس', 'Gender'), 'gender', {
                select: [t('ذكر', 'Male'), t('أنثى', 'Female'), t('غير معروف', 'Unknown')],
              })}
              {field(t('فصيلة الدم', 'Blood group'), 'bloodGroup', {
                select: [
                  'A+',
                  'A−',
                  'B+',
                  'B−',
                  'AB+',
                  'AB−',
                  'O+',
                  'O−',
                  t('غير معروف', 'Unknown'),
                ],
              })}
              {field(t('الطول (سم)', 'Height (cm)'), 'height', {
                type: 'number',
                min: 20,
                max: 250,
              })}
              {field(t('الوزن (كغ)', 'Weight (kg)'), 'weight', {
                type: 'number',
                min: 1,
                max: 500,
              })}
              {field(t('العنوان', 'Address'), 'address')}
              {field(t('الهاتف', 'Phone'), 'phone')}
            </>,
          )}
          {section(
            t('التاريخ الطبي', 'Medical history'),
            <>
              {field(t('أمراض مزمنة', 'Chronic diseases'), 'chronicDiseases', { textarea: true })}
              {field(t('أمراض سابقة', 'Previous illnesses'), 'previousIllnesses', {
                textarea: true,
              })}
              {field(t('عمليات سابقة', 'Previous surgeries'), 'surgeries', { textarea: true })}
              {field(t('الحساسية المعروفة', 'Known allergies'), 'allergies', { textarea: true })}
              {field(t('حساسية الأدوية', 'Medication allergies'), 'medicationAllergies', {
                textarea: true,
              })}
              {field(t('الأدوية الحالية', 'Current medications'), 'medications', {
                textarea: true,
              })}
              {field(t('تنويم سابق', 'Previous hospitalizations'), 'hospitalizations', {
                textarea: true,
              })}
              {field(t('التاريخ العائلي', 'Family history'), 'familyHistory', { textarea: true })}
            </>,
          )}
          {section(
            t('جهة اتصال للطوارئ', 'Emergency contact'),
            <>
              {field(t('الاسم الكامل', 'Full name'), 'emergencyName')}
              {field(t('صلة القرابة', 'Relationship'), 'emergencyRelationship')}
              {field(t('الهاتف', 'Phone'), 'emergencyPhone')}
            </>,
          )}
          {section(
            t('معلومات إضافية', 'Additional information'),
            <>
              {field(t('ملاحظات طبية إضافية', 'Additional medical notes'), 'notes', {
                textarea: true,
              })}
              <label className="field">
                {t('تقارير ومرفقات (PDF/JPG/PNG حتى 5MB)', 'Reports (PDF/JPG/PNG up to 5MB)')}
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => upload(e.target.files)}
                />
              </label>
              {form.documents.map((doc) => (
                <p key={`${doc.name}-${doc.size}`}>{doc.name}</p>
              ))}
            </>,
          )}
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <button className="btn btn--primary" disabled={busy} onClick={save}>
            {busy ? t('جارٍ الحفظ…', 'Saving…') : t('حفظ الملف', 'Save record')}
          </button>
          <button
            className="btn btn--ghost"
            disabled={busy}
            onClick={() => {
              setEditing(false);
              setError('');
            }}
          >
            {t('إلغاء', 'Cancel')}
          </button>
        </div>
      )}
      <section aria-labelledby="history-heading">
        <h2 id="history-heading">{t('سجل الزيارات', 'Visit history')}</h2>
        {history.length ? (
          <div className="grid grid--cards">
            {history.map((appointment) => (
              <AppointmentCard key={appointment.id} appointment={appointment} />
            ))}
          </div>
        ) : (
          <p>{t('لا يوجد سجل زيارات.', 'No visit history.')}</p>
        )}
      </section>
    </div>
  );
}
