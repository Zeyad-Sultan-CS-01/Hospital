import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { APPOINTMENT_STATUS } from '../models/enums.js';
import { patientsApi } from '../services/mockApi.js';
import { clinicWorkflow } from '../services/clinicWorkflow.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatArabicDate } from '../utils/format.js';
import AsyncState from '../components/ui/AsyncState.jsx';
import Button from '../components/ui/Button.jsx';
import Icon from '../components/ui/Icon.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';

/** Doctor: consultation workflow and visit details for the assigned doctor. */
export default function VisitDetailsPage() {
  const { appointmentId } = useParams();
  const { user } = useAuth();

  useDocumentTitle('تفاصيل الزيارة');

  const appointmentQuery = useAsync(
    () => clinicWorkflow.getAppointmentForDoctor(appointmentId, user.id),
    `visit|${appointmentId}`,
  );
  const patientId = appointmentQuery.data?.patientId;

  const patientQuery = useAsync(
    () => (patientId ? patientsApi.getById(patientId) : Promise.resolve(null)),
    `visit-patient|${patientId}`,
  );
  const visitQuery = useAsync(
    () => clinicWorkflow.getVisitByAppointmentId(appointmentId, user.id),
    `visit-record|${appointmentId}|${appointmentQuery.data?.status ?? 'loading'}`,
  );

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({ diagnosis: '', medication: '' });
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    clinicalNotes: '',
    diagnosis: '',
    medication: '',
    dose: '',
  });
  const submittingRef = useRef(false);

  useEffect(() => {
    const visit = visitQuery.data;
    if (!visit) return;
    setForm({
      clinicalNotes: visit.clinicalNotes ?? '',
      diagnosis: visit.diagnoses?.[0]?.name ?? '',
      medication: visit.prescriptions?.[0]?.medication ?? '',
      dose: visit.prescriptions?.[0]?.dose ?? '',
    });
  }, [visitQuery.data]);

  const reloadVisit = () => {
    appointmentQuery.reload();
    visitQuery.reload();
  };

  const buildVisitPatch = () => {
    const diagnosisName = form.diagnosis.trim();
    const medication = form.medication.trim();
    const dose = form.dose.trim();
    const existingDiagnoses = visitQuery.data?.diagnoses ?? [];
    const existingPrescriptions = visitQuery.data?.prescriptions ?? [];

    const diagnoses = existingDiagnoses.length
      ? diagnosisName
        ? [{ ...existingDiagnoses[0], name: diagnosisName }, ...existingDiagnoses.slice(1)]
        : existingDiagnoses.slice(1)
      : diagnosisName
        ? [{ name: diagnosisName }]
        : [];

    const prescriptions = existingPrescriptions.length
      ? medication || dose
        ? [{ ...existingPrescriptions[0], medication, dose }, ...existingPrescriptions.slice(1)]
        : existingPrescriptions.slice(1)
      : medication || dose
        ? [{ medication, dose }]
        : [];

    return { clinicalNotes: form.clinicalNotes, diagnoses, prescriptions };
  };

  const applyWorkflowError = (error, fallbackMessage) => {
    const message = error?.message || fallbackMessage;
    if (message.includes('يجب إدخال التشخيص قبل إكمال الزيارة')) {
      setFieldErrors({ diagnosis: message, medication: '' });
      return;
    }
    if (message.includes('يجب إدخال اسم الدواء')) {
      setFieldErrors({ diagnosis: '', medication: message });
      return;
    }
    setActionError(message);
  };

  const startConsultation = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setActionError(null);
    setFieldErrors({ diagnosis: '', medication: '' });
    setSuccess('');
    try {
      await clinicWorkflow.transitionAppointmentStatus(
        appointmentId,
        APPOINTMENT_STATUS.IN_CONSULTATION,
      );
      const appointment = await clinicWorkflow.getAppointmentForDoctor(appointmentId, user.id);
      await clinicWorkflow.createVisit(
        {
          appointmentId,
          patientId: appointment.patientId,
          doctorId: user.id,
          visitDate: appointment.date,
          diagnoses: [],
          prescriptions: [],
          clinicalNotes: '',
        },
        user.id,
      );
      setSuccess('بدأ الكشف ويمكنك الآن تسجيل تفاصيل الزيارة.');
      reloadVisit();
    } catch (error) {
      setActionError(error.message || 'تعذّر بدء الكشف.');
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  };

  const saveDraft = async () => {
    if (!visitQuery.data || submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setActionError(null);
    setFieldErrors({ diagnosis: '', medication: '' });
    setSuccess('');
    try {
      await clinicWorkflow.updateVisit(visitQuery.data.id, buildVisitPatch(), user.id);
      setSuccess('تم حفظ المسودة.');
      visitQuery.reload();
    } catch (error) {
      applyWorkflowError(error, 'تعذّر حفظ المسودة.');
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  };

  const saveAndComplete = async () => {
    if (!visitQuery.data || submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setActionError(null);
    setFieldErrors({ diagnosis: '', medication: '' });
    setSuccess('');
    try {
      await clinicWorkflow.updateVisit(visitQuery.data.id, buildVisitPatch(), user.id);
      await clinicWorkflow.completeVisit(visitQuery.data.id, user.id);
      setSuccess('تم حفظ الزيارة وإكمال الموعد بنجاح.');
      reloadVisit();
    } catch (error) {
      applyWorkflowError(error, 'تعذّر إكمال الزيارة.');
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="page page--narrow">
      <nav className="breadcrumb" aria-label="مسار التنقّل">
        <Link className="link-back" to="/doctor">
          <Icon name="arrowRight" />
          <span>مرضى اليوم</span>
        </Link>
      </nav>

      <AsyncState
        status={
          appointmentQuery.status === 'loading' && appointmentQuery.data
            ? 'success'
            : appointmentQuery.status
        }
        error={appointmentQuery.error}
        onRetry={appointmentQuery.reload}
      >
        {appointmentQuery.data && (
          <div className="card">
            <div className="appointment-card__head">
              <h1>تفاصيل الزيارة</h1>
              <StatusBadge status={appointmentQuery.data.status} />
            </div>
            <dl className="record__list">
              <div>
                <dt>المريض</dt>
                <dd>{appointmentQuery.data.patientName}</dd>
              </div>
              <div>
                <dt>التاريخ</dt>
                <dd>{formatArabicDate(appointmentQuery.data.date)}</dd>
              </div>
              <div>
                <dt>الوقت</dt>
                <dd>
                  <span className="num">{appointmentQuery.data.time}</span>
                </dd>
              </div>
              <div>
                <dt>رقم الحجز</dt>
                <dd>
                  <span className="code">{appointmentQuery.data.bookingNumber}</span>
                </dd>
              </div>
            </dl>

            {actionError && (
              <p className="error" role="alert">
                {actionError}
              </p>
            )}

            {success && (
              <p className="success-banner" role="status">
                {success}
              </p>
            )}

            {appointmentQuery.data.status === APPOINTMENT_STATUS.WAITING && (
              <Button onClick={startConsultation} loading={busy}>
                {busy ? 'جارٍ البدء…' : 'بدء الكشف'}
              </Button>
            )}

            {appointmentQuery.data.status === APPOINTMENT_STATUS.IN_CONSULTATION &&
              !visitQuery.data && (
                <Button onClick={startConsultation} loading={busy}>
                  {busy ? 'جارٍ التجهيز…' : 'بدء كتابة الزيارة'}
                </Button>
              )}

            {visitQuery.data?.status === 'draft' && (
              <section className="medical-form" aria-labelledby="visit-form-heading">
                <h2 id="visit-form-heading">تفاصيل الزيارة</h2>
                <label className="field">
                  <span>التشخيص</span>
                  <input
                    value={form.diagnosis}
                    aria-invalid={Boolean(fieldErrors.diagnosis)}
                    onChange={(event) => {
                      const value = event.target.value;
                      setForm((current) => ({ ...current, diagnosis: value }));
                      if (fieldErrors.diagnosis) {
                        setFieldErrors((current) => ({ ...current, diagnosis: '' }));
                      }
                    }}
                  />
                  {fieldErrors.diagnosis && (
                    <p className="field__error" role="alert">
                      {fieldErrors.diagnosis}
                    </p>
                  )}
                </label>
                <label className="field">
                  <span>الدواء</span>
                  <input
                    value={form.medication}
                    aria-invalid={Boolean(fieldErrors.medication)}
                    onChange={(event) => {
                      const value = event.target.value;
                      setForm((current) => ({ ...current, medication: value }));
                      if (fieldErrors.medication) {
                        setFieldErrors((current) => ({ ...current, medication: '' }));
                      }
                    }}
                  />
                  {fieldErrors.medication && (
                    <p className="field__error" role="alert">
                      {fieldErrors.medication}
                    </p>
                  )}
                </label>
                <label className="field">
                  <span>الجرعة</span>
                  <input
                    value={form.dose}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, dose: event.target.value }))
                    }
                  />
                </label>
                <label className="field">
                  <span>ملاحظات سريرية</span>
                  <textarea
                    rows="4"
                    value={form.clinicalNotes}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, clinicalNotes: event.target.value }))
                    }
                  />
                </label>
                <div className="row">
                  <Button variant="secondary" onClick={saveDraft} disabled={busy}>
                    حفظ مسودة
                  </Button>
                  <Button onClick={saveAndComplete} loading={busy}>
                    {busy ? 'جارٍ الحفظ…' : 'حفظ وإكمال الزيارة'}
                  </Button>
                </div>
              </section>
            )}

            {visitQuery.data?.status === 'completed' && (
              <section className="record" aria-labelledby="completed-visit-heading">
                <h2 id="completed-visit-heading">ملخص الكشف الطبي</h2>
                <dl className="record__list">
                  <div>
                    <dt>التشخيص</dt>
                    <dd>
                      {visitQuery.data.diagnoses?.length
                        ? visitQuery.data.diagnoses.map((diagnosis) => diagnosis.name).join('، ')
                        : 'لا يوجد'}
                    </dd>
                  </div>
                  <div>
                    <dt>الوصفة الطبية</dt>
                    <dd>
                      {visitQuery.data.prescriptions?.length ? (
                        <ul>
                          {visitQuery.data.prescriptions.map((prescription) => (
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
                    <dd>{visitQuery.data.clinicalNotes || 'لا توجد'}</dd>
                  </div>
                </dl>
              </section>
            )}
          </div>
        )}
      </AsyncState>

      <section aria-labelledby="patient-heading">
        <h2 id="patient-heading">بيانات المريض</h2>
        <AsyncState
          status={patientQuery.status}
          error={patientQuery.error}
          isEmpty={!patientQuery.data}
          emptyMessage="لا تتوفر بيانات إضافية للمريض."
          onRetry={patientQuery.reload}
        >
          {patientQuery.data && (
            <div className="card record">
              <dl className="record__list">
                <div>
                  <dt>الاسم</dt>
                  <dd>{patientQuery.data.name}</dd>
                </div>
                <div>
                  <dt>العمر</dt>
                  <dd>{patientQuery.data.age}</dd>
                </div>
                <div>
                  <dt>فصيلة الدم</dt>
                  <dd>
                    <bdi dir="ltr">{patientQuery.data.bloodType || 'غير محدد'}</bdi>
                  </dd>
                </div>
                <div>
                  <dt>ملاحظات</dt>
                  <dd>{patientQuery.data.notes || 'لا توجد'}</dd>
                </div>
              </dl>
            </div>
          )}
        </AsyncState>
      </section>
    </div>
  );
}
