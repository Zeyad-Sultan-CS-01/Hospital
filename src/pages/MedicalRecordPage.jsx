import { useEffect, useRef, useState } from 'react';
import { appointmentsApi } from '../services/mockApi.js';
import { clinicWorkflow } from '../services/clinicWorkflow.js';
import { medicalRecordsApi, validateMedicalRecord } from '../services/medicalRecords.js';
import { formatArabicDate } from '../utils/format.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';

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
const FIELD_LABELS = {
  dateOfBirth: 'تاريخ الميلاد',
  gender: 'الجنس',
  bloodGroup: 'فصيلة الدم',
  height: 'الطول',
  weight: 'الوزن',
  address: 'العنوان',
  phone: 'الهاتف',
  chronicDiseases: 'أمراض مزمنة',
  previousIllnesses: 'أمراض سابقة',
  surgeries: 'عمليات سابقة',
  allergies: 'الحساسية المعروفة',
  medicationAllergies: 'حساسية الأدوية',
  medications: 'الأدوية الحالية',
  hospitalizations: 'تنويم سابق',
  familyHistory: 'التاريخ العائلي',
  emergencyName: 'اسم جهة الطوارئ',
  emergencyRelationship: 'صلة القرابة',
  emergencyPhone: 'هاتف الطوارئ',
  notes: 'ملاحظات',
};
export default function MedicalRecordPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  useDocumentTitle('ملفي الطبي');
  const [record, setRecord] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const [dismissed, setDismissed] = useState(false);
  const [attachmentBusy, setAttachmentBusy] = useState('');
  const [attachmentError, setAttachmentError] = useState('');
  const sessionDocumentIds = useRef(new Set());
  const openAttachment = async (document, download = false) => {
    const previewWindow = download ? null : window.open('', '_blank');
    if (previewWindow) previewWindow.opener = null;
    if (!download && !previewWindow) {
      setAttachmentError('تعذّر فتح نافذة المعاينة. اسمح بالنوافذ المنبثقة أو استخدم التنزيل.');
      return;
    }
    setAttachmentBusy(document.id);
    setAttachmentError('');
    let url;
    try {
      const stored = await medicalRecordsApi.getDocument(user.id, document.id);
      if (!stored?.blob) throw new Error('المرفق غير متاح في التخزين المحلي.');
      url = URL.createObjectURL(stored.blob);
      if (download) {
        const link = window.document.createElement('a');
        link.href = url;
        link.download = stored.name;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        previewWindow.location.href = url;
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch (attachmentIssue) {
      previewWindow?.close();
      if (url) URL.revokeObjectURL(url);
      setAttachmentError(attachmentIssue.message || 'تعذّر فتح المرفق.');
    } finally {
      setAttachmentBusy('');
    }
  };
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
        if (active) setError('تعذّر تحميل الملف الطبي.');
      });
    Promise.all([
      clinicWorkflow.getVisitsByPatientId(user.id, user.id),
      appointmentsApi.list({ patientId: user.id }).catch(() => []),
    ])
      .then(([visits, appointments]) => {
        if (!active) return;
        const appointmentById = new Map(appointments.map((item) => [item.id, item]));
        setHistory(
          visits.map((visit) => ({
            ...visit,
            appointment: appointmentById.get(visit.appointmentId) ?? null,
          })),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user.id, user.phone]);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const save = async (draft = false) => {
    setBusy(true);
    setError('');
    try {
      const saved = await medicalRecordsApi.save(user.id, { ...form, name: user.name }, { draft });
      setRecord(saved);
      setForm({ ...EMPTY, ...saved });
      setEditing(false);
      toast(
        saved.status === 'complete'
          ? 'اكتمل الملف الطبي وتم حفظه.'
          : 'حُفظت المعلومات كمسودة غير مكتملة.',
        { tone: 'success' },
      );
    } catch (err) {
      setError(err.message || 'تعذّر حفظ الملف.');
    } finally {
      setBusy(false);
    }
  };
  const upload = async (files) => {
    const accepted = [...files];
    if (
      accepted.some(
        (file) =>
          !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) ||
          file.size > 5 * 1024 * 1024,
      )
    ) {
      setError('الملفات المسموحة PDF أو JPG أو PNG وبحد أقصى 5 ميغابايت لكل ملف.');
      return;
    }
    try {
      const saved = await medicalRecordsApi.saveDocuments(user.id, accepted);
      saved.forEach((document) => sessionDocumentIds.current.add(document.id));
      setForm((current) => ({ ...current, documents: [...current.documents, ...saved] }));
      setError('');
    } catch (uploadError) {
      setError(uploadError.message);
    }
  };
  const field = (label, key, options = {}) => (
    <label className="field" key={key}>
      <span>
        {label}
        {options.required ? ' *' : ''}
      </span>
      {options.select ? (
        <select value={form[key] || ''} onChange={(e) => update(key, e.target.value)}>
          <option value="">{'اختر'}</option>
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
        <h1>{'ملفي الطبي'}</h1>
        <p>{record ? 'حالة الملف: محفوظ' : 'الملف الطبي غير مكتمل'}</p>
      </header>
      {!record && !editing && !dismissed && (
        <section className="card">
          <h2>{'مرحباً بك في شفاء'}</h2>
          <p>{'أكمل معلوماتك الطبية لتسهيل متابعة رعايتك الصحية.'}</p>
          <button className="btn btn--primary" onClick={() => setEditing(true)}>
            {'إنشاء ملفي الطبي'}
          </button>
          <button className="btn btn--ghost" onClick={() => setDismissed(true)}>
            {'لاحقاً'}
          </button>
        </section>
      )}
      {!record && dismissed && !editing && (
        <button className="btn btn--primary" onClick={() => setEditing(true)}>
          {'إنشاء ملفي الطبي'}
        </button>
      )}
      {record && !editing && (
        <>
          <section className="card record">
            <h2>{record.name || user.name}</h2>
            <p>{'حالة الملف: مكتمل جزئياً أو كلياً حسب المعلومات المحفوظة.'}</p>
            <dl className="record__list">
              {Object.entries(record)
                .filter(
                  ([key, value]) => !['patientId', 'updatedAt', 'documents'].includes(key) && value,
                )
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{FIELD_LABELS[key] || key}</dt>
                    <dd>{String(value)}</dd>
                  </div>
                ))}
            </dl>
            {record.documents?.length > 0 && (
              <section aria-label={'المرفقات الطبية'}>
                <h3>{'المرفقات الطبية'}</h3>
                <ul>
                  {record.documents.map((document) => (
                    <li key={document.id}>
                      <span>
                        {document.name} · {document.type} ·{' '}
                        {(document.size / 1024 / 1024).toFixed(2)} MB
                      </span>{' '}
                      <button
                        type="button"
                        className="btn btn--ghost"
                        disabled={attachmentBusy === document.id}
                        onClick={() => openAttachment(document)}
                      >
                        {'فتح'}
                      </button>{' '}
                      <button
                        type="button"
                        className="btn btn--secondary"
                        disabled={attachmentBusy === document.id}
                        onClick={() => openAttachment(document, true)}
                      >
                        {'تنزيل'}
                      </button>
                    </li>
                  ))}
                </ul>
                {attachmentError && <p role="alert">{attachmentError}</p>}
              </section>
            )}
            <button className="btn btn--primary" onClick={() => setEditing(true)}>
              {'تعديل الملف الطبي'}
            </button>
          </section>
        </>
      )}
      {editing && (
        <div className="medical-form">
          {section(
            'المعلومات الشخصية',
            <>
              <label className="field">
                <span>{'الاسم الكامل (من الحساب)'}</span>
                <input value={user.name || ''} readOnly aria-describedby="account-name-help" />
                <small id="account-name-help">
                  {'يُدار الاسم من بيانات الحساب ولا يمكن تغييره هنا.'}
                </small>
              </label>
              {field('تاريخ الميلاد', 'dateOfBirth', { type: 'date' })}
              {field('الجنس', 'gender', {
                select: ['ذكر', 'أنثى', 'غير معروف'],
              })}
              {field('فصيلة الدم', 'bloodGroup', {
                select: ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'غير معروف'],
              })}
              {field('الطول (سم)', 'height', {
                type: 'number',
                min: 20,
                max: 250,
              })}
              {field('الوزن (كغ)', 'weight', {
                type: 'number',
                min: 1,
                max: 500,
              })}
              {field('العنوان', 'address')}
              {field('الهاتف', 'phone')}
            </>,
          )}
          {section(
            'التاريخ الطبي',
            <>
              {field('أمراض مزمنة', 'chronicDiseases', { textarea: true })}
              {field('أمراض سابقة', 'previousIllnesses', {
                textarea: true,
              })}
              {field('عمليات سابقة', 'surgeries', { textarea: true })}
              {field('الحساسية المعروفة', 'allergies', { textarea: true })}
              {field('حساسية الأدوية', 'medicationAllergies', {
                textarea: true,
              })}
              {field('الأدوية الحالية', 'medications', {
                textarea: true,
              })}
              {field('تنويم سابق', 'hospitalizations', {
                textarea: true,
              })}
              {field('التاريخ العائلي', 'familyHistory', { textarea: true })}
            </>,
          )}
          {section(
            'جهة اتصال للطوارئ',
            <>
              {field('الاسم الكامل', 'emergencyName')}
              {field('صلة القرابة', 'emergencyRelationship')}
              {field('الهاتف', 'emergencyPhone')}
            </>,
          )}
          {section(
            'معلومات إضافية',
            <>
              {field('ملاحظات طبية إضافية', 'notes', {
                textarea: true,
              })}
              <label className="field">
                {'تقارير ومرفقات (PDF/JPG/PNG حتى 5MB)'}
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={async (e) => {
                    await upload(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
              {form.documents.map((doc) => (
                <p key={doc.id || `${doc.name}-${doc.size}`}>
                  {doc.name} · {doc.type} · {(doc.size / 1024 / 1024).toFixed(2)} MB
                </p>
              ))}
            </>,
          )}
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <button className="btn btn--secondary" disabled={busy} onClick={() => save(true)}>
            {'حفظ كمسودة'}
          </button>
          <button
            className="btn btn--primary"
            disabled={busy}
            onClick={() => {
              const result = validateMedicalRecord(form);
              if (!result.complete) {
                setError('أكمل تاريخ الميلاد والجنس وفصيلة الدم لإكمال الملف، أو احفظه كمسودة.');
                return;
              }
              save(false);
            }}
          >
            {busy ? 'جارٍ الحفظ…' : 'حفظ الملف'}
          </button>
          <button
            className="btn btn--ghost"
            disabled={busy}
            onClick={() => {
              medicalRecordsApi
                .deleteDocuments(user.id, [...sessionDocumentIds.current])
                .catch(() => {});
              sessionDocumentIds.current.clear();
              setEditing(false);
              setError('');
            }}
          >
            {'إلغاء'}
          </button>
        </div>
      )}
      <section aria-labelledby="history-heading">
        <h2 id="history-heading">{'سجل الزيارات'}</h2>
        {history.length ? (
          <div className="grid grid--cards">
            {history.map((visit) => (
              <article key={visit.id} className="card record">
                <div className="appointment-card__head">
                  <h3>{visit.appointment?.doctorName || 'زيارة مكتملة'}</h3>
                  <span className="muted">{formatArabicDate(visit.visitDate)}</span>
                </div>
                {visit.appointment?.bookingNumber && (
                  <p className="muted">
                    رقم الحجز: <span className="code">{visit.appointment.bookingNumber}</span>
                  </p>
                )}
                <dl className="record__list">
                  <div>
                    <dt>التشخيص</dt>
                    <dd>
                      {visit.diagnoses?.length
                        ? visit.diagnoses.map((diagnosis) => diagnosis.name).join('، ')
                        : 'لا يوجد'}
                    </dd>
                  </div>
                  <div>
                    <dt>الأدوية</dt>
                    <dd>
                      {visit.prescriptions?.length ? (
                        <ul>
                          {visit.prescriptions.map((prescription) => (
                            <li key={prescription.id ?? prescription.medication}>
                              {prescription.medication}
                              {prescription.dose ? ` — ${prescription.dose}` : ''}
                              {prescription.frequency ? ` (${prescription.frequency})` : ''}
                              {prescription.duration ? ` — ${prescription.duration}` : ''}
                              {prescription.instructions ? ` — ${prescription.instructions}` : ''}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        'لا توجد'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>ملاحظات سريرية</dt>
                    <dd>{visit.clinicalNotes || 'لا توجد'}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        ) : (
          <p>{'لا يوجد سجل زيارات.'}</p>
        )}
      </section>
    </div>
  );
}
