import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import AppointmentQrScanner from '../components/appointments/AppointmentQrScanner.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import Button from '../components/ui/Button.jsx';
import Icon from '../components/ui/Icon.jsx';
import { APPOINTMENT_STATUS } from '../models/enums.js';
import { appointmentsApi } from '../services/mockApi.js';
import { clinicWorkflow } from '../services/clinicWorkflow.js';
import { isAppointmentQrReference } from '../utils/appointmentQrReference.js';
import { formatArabicDate, todayISO } from '../utils/format.js';

export default function ReceptionAppointmentScannerPage() {
  const [manualReference, setManualReference] = useState('');
  const [scannedReference, setScannedReference] = useState('');
  const [lookupStatus, setLookupStatus] = useState('idle');
  const [lookupError, setLookupError] = useState('');
  const [eligibilityError, setEligibilityError] = useState('');
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');
  const [appointment, setAppointment] = useState(null);
  const [canCheckIn, setCanCheckIn] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const lookupLockRef = useRef(false);

  const identifyAppointment = async (rawReference) => {
    const reference = String(rawReference ?? '').trim();
    setManualReference(reference);
    setLookupError('');
    setEligibilityError('');
    setActionError('');
    setSuccess('');

    if (!isAppointmentQrReference(reference)) {
      setAppointment(null);
      setCanCheckIn(false);
      setLookupStatus('error');
      setLookupError('صيغة رمز QR غير صالحة. أدخل مرجع موعد Shifaa أو امسح الرمز الصحيح.');
      return;
    }
    if (lookupLockRef.current || (scannedReference === reference && appointment)) return;

    lookupLockRef.current = true;
    setLookupStatus('loading');
    setAppointment(null);
    setCanCheckIn(false);
    try {
      const found = await appointmentsApi.getByQrReference(reference);
      setAppointment(found);
      setScannedReference(reference);
      setLookupStatus('success');
      try {
        await clinicWorkflow.validateAppointmentQrCheckIn(reference, {
          expectedPatientId: found.patientId,
          expectedDoctorId: found.doctorId,
        });
        setCanCheckIn(true);
      } catch (error) {
        setCanCheckIn(false);
        setEligibilityError(error.message || 'هذا الموعد غير مؤهل لتسجيل الوصول.');
      }
    } catch (error) {
      setAppointment(null);
      setLookupStatus('error');
      setLookupError(error.message || 'تعذّر العثور على الموعد. حاول مرة أخرى.');
    } finally {
      lookupLockRef.current = false;
    }
  };

  const confirmCheckIn = async () => {
    if (!appointment || !canCheckIn || busy) return;
    setBusy(true);
    setActionError('');
    setSuccess('');
    try {
      const current = await clinicWorkflow.validateAppointmentQrCheckIn(scannedReference, {
        expectedPatientId: appointment.patientId,
        expectedDoctorId: appointment.doctorId,
      });
      if (current.id !== appointment.id)
        throw new Error('تغيّر الموعد المرتبط بهذا الرمز. أعد المسح.');
      const waitingAppointment = await clinicWorkflow.checkInAndQueue(
        appointment.id,
        appointment.patientId,
      );
      setAppointment(waitingAppointment);
      setCanCheckIn(false);
      setSuccess('تم تأكيد وصول المريض بنجاح');
      setConfirmOpen(false);
    } catch (error) {
      setActionError(error.message || 'تعذّر تسجيل الوصول. حدّث البيانات ثم أعد المحاولة.');
      setCanCheckIn(false);
    } finally {
      setBusy(false);
    }
  };

  // Reason shown next to the (disabled) arrival button: status problems first, then the same-day rule.
  const arrivalReason = (() => {
    if (!appointment) return '';
    if (
      appointment.status === APPOINTMENT_STATUS.CANCELLED ||
      appointment.status === APPOINTMENT_STATUS.COMPLETED
    ) {
      return eligibilityError;
    }
    if (appointment.date !== todayISO()) {
      return `الموعد يوم ${formatArabicDate(appointment.date)}، وليس اليوم`;
    }
    return eligibilityError;
  })();

  return (
    <div className="page reception-scanner-page">
      <PageHeader
        title="مسح رمز الموعد"
        description="اعثر على الحجز وتحقق من تفاصيله قبل تسجيل وصول المريض."
        className="reception-scanner-header"
        actions={
          <Link className="btn btn--ghost" to="/reception">
            العودة إلى لوحة الاستقبال
          </Link>
        }
      />

      <div className="reception-scanner-layout">
        <AppointmentQrScanner onReference={(reference) => void identifyAppointment(reference)} />

        <section className="card reception-scanner-manual" aria-labelledby="manual-qr-heading">
          <div className="reception-scanner-section-heading">
            <span className="reception-scanner-section-heading__icon" aria-hidden="true">
              <Icon name="search" size={20} />
            </span>
            <div>
              <h2 id="manual-qr-heading">إدخال مرجع QR يدويًا</h2>
              <p className="muted">بديل سريع عند عدم توفر الكاميرا.</p>
            </div>
          </div>
          <p className="muted">
            استخدم هذا الخيار إذا تعذّر تشغيل الكاميرا. أدخل المرجع الموجود داخل رمز الموعد.
          </p>
          <form
            className="reception-scanner-manual__form"
            onSubmit={(event) => {
              event.preventDefault();
              void identifyAppointment(manualReference);
            }}
          >
            <label htmlFor="appointment-qr-reference">مرجع QR للحجز</label>
            <input
              id="appointment-qr-reference"
              dir="ltr"
              autoComplete="off"
              spellCheck="false"
              value={manualReference}
              onChange={(event) => setManualReference(event.target.value)}
              placeholder="apqr_v1_…"
            />
            <Button type="submit" loading={lookupStatus === 'loading'}>
              البحث عن الموعد
            </Button>
          </form>
        </section>
      </div>

      <section className="reception-scanner-guide" aria-labelledby="scanner-guide-heading">
        <div className="reception-scanner-guide__intro">
          <span className="reception-scanner-section-heading__icon" aria-hidden="true">
            <Icon name="info" size={20} />
          </span>
          <div>
            <h2 id="scanner-guide-heading">خطوات تسجيل الوصول</h2>
            <p className="muted">اتبع الخطوات التالية لإتمام الإجراء بسرعة.</p>
          </div>
        </div>
        <ol className="reception-scanner-guide__steps">
          <li>
            <span>1</span>اطلب من المريض عرض QR الخاص بالموعد.
          </li>
          <li>
            <span>2</span>اضغط بدء المسح ووجّه الكاميرا نحو الرمز.
          </li>
          <li>
            <span>3</span>راجع بيانات الموعد ثم أكد الوصول.
          </li>
        </ol>
      </section>

      {lookupStatus === 'loading' && (
        <p className="state" role="status">
          جارٍ التحقق من مرجع الموعد…
        </p>
      )}
      {lookupError && (
        <p className="error" role="alert">
          {lookupError}
        </p>
      )}

      {appointment && lookupStatus === 'success' && (
        <section className="card reception-scan-result" aria-labelledby="scan-result-heading">
          <div className="reception-scan-result__heading">
            <div>
              <h2 id="scan-result-heading">بيانات الموعد</h2>
              <p className="muted">تم جلب البيانات من سجل المواعيد المحفوظ.</p>
            </div>
            <StatusBadge status={appointment.status} />
          </div>
          <dl className="summary-list">
            <div>
              <dt>اسم المريض</dt>
              <dd>{appointment.patientName}</dd>
            </div>
            <div>
              <dt>رقم الحجز</dt>
              <dd className="code">{appointment.bookingNumber}</dd>
            </div>
            <div>
              <dt>الطبيب</dt>
              <dd>{appointment.doctorName}</dd>
            </div>
            <div>
              <dt>التاريخ</dt>
              <dd>{formatArabicDate(appointment.date)}</dd>
            </div>
            <div>
              <dt>الوقت</dt>
              <dd>{appointment.time}</dd>
            </div>
            <div>
              <dt>الوصول</dt>
              <dd>{appointment.checkedInAt ? 'وصل إلى العيادة' : 'لم يصل بعد'}</dd>
            </div>
          </dl>
          {arrivalReason && !success && (
            <p className="error" role="alert">
              {arrivalReason}
            </p>
          )}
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
          <Button
            onClick={() => setConfirmOpen(true)}
            disabled={!canCheckIn}
            title={!canCheckIn && arrivalReason ? arrivalReason : undefined}
          >
            تأكيد الوصول
          </Button>
        </section>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="تأكيد تسجيل الوصول"
        message={`تأكيد وصول ${appointment?.patientName ?? 'المريض'} للموعد مع ${appointment?.doctorName ?? 'الطبيب'}؟ سيتم إضافته إلى قائمة الانتظار.`}
        confirmLabel="تأكيد الوصول وإضافة إلى الانتظار"
        tone="primary"
        busy={busy}
        onConfirm={confirmCheckIn}
        onCancel={() => setConfirmOpen(false)}
      />

      {lookupStatus === 'idle' && (
        <p className="muted reception-scanner-page__privacy">
          يعرض هذا الإجراء معلومات الموعد الأساسية فقط. لا يعرض السجل الطبي أو التشخيصات أو الوصفات.
        </p>
      )}
      {appointment?.status === APPOINTMENT_STATUS.WAITING && !canCheckIn && !success && (
        <p className="sr-only" role="status">
          الموعد موجود بالفعل في قائمة انتظار الطبيب.
        </p>
      )}
    </div>
  );
}
