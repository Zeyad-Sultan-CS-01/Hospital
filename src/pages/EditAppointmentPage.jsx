import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { APPOINTMENT_STATUS } from '../models/enums.js';
import { appointmentsApi, catalogApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';
import AsyncState from '../components/ui/AsyncState.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Icon from '../components/ui/Icon.jsx';
import Select from '../components/ui/Select.jsx';
import { formatArabicDate } from '../utils/format.js';
import { groupUpcomingSlotsByDate } from '../utils/slots.js';

/**
 * Patient: reschedule an own appointment to another available slot.
 *
 * Only future, still-free slots are offered; the mock API re-validates past
 * dates, conflicts and slot availability, and its error is surfaced inline.
 */
export default function EditAppointmentPage() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const patientAccess = user?.role === 'patient' ? { actorPatientId: user.id } : undefined;

  useDocumentTitle('تعديل الموعد');

  const appointmentQuery = useAsync(
    () => appointmentsApi.getById(appointmentId, patientAccess),
    `appointment|${appointmentId}|${user?.id ?? ''}`,
  );
  const doctorId = appointmentQuery.data?.doctorId;

  const availabilityQuery = useAsync(
    () => (doctorId ? catalogApi.listDoctorAvailability(doctorId) : Promise.resolve([])),
    `availability|${doctorId}`,
  );

  const grouped = useMemo(
    () => groupUpcomingSlotsByDate(availabilityQuery.data),
    [availabilityQuery.data],
  );
  const dates = useMemo(() => grouped.map(([date]) => date), [grouped]);

  const [draft, setDraft] = useState({ date: '', time: '' });
  const [errors, setErrors] = useState({});
  const [submit, setSubmit] = useState({ status: 'idle', error: null });

  const timesForDate = useMemo(
    () => grouped.find(([groupDate]) => groupDate === draft.date)?.[1] ?? [],
    [grouped, draft.date],
  );

  const validate = () => {
    const next = {};
    if (!draft.date) next.date = 'يرجى اختيار التاريخ الجديد.';
    if (!draft.time || !timesForDate.some((slot) => slot.startTime === draft.time)) {
      next.time = 'يرجى اختيار وقت متاح من القائمة.';
    }
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submit.status === 'loading') return;

    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmit({ status: 'loading', error: null });
    try {
      await appointmentsApi.update(
        appointmentId,
        { date: draft.date, time: draft.time },
        patientAccess,
      );
      toast('تم تحديث الموعد بنجاح.', { tone: 'success' });
      navigate('/appointments', { replace: true });
    } catch (error) {
      setSubmit({ status: 'error', error });
      // The slot may have been taken meanwhile — refresh the offered times.
      availabilityQuery.reload();
      setDraft((current) => ({ ...current, time: '' }));
    }
  };

  const appointment = appointmentQuery.data;
  const isPending = appointment?.status === APPOINTMENT_STATUS.PENDING;

  return (
    <div className="page page--narrow">
      <nav className="breadcrumb" aria-label="مسار التنقّل">
        <Link className="link-back" to="/appointments">
          <Icon name="arrowRight" />
          <span>مواعيدي</span>
        </Link>
      </nav>

      <header className="page-header">
        <h1>تعديل الموعد</h1>
        <p className="muted">اختر يومًا ووقتًا متاحين لنقل الموعد إليه.</p>
      </header>

      <AsyncState
        status={appointmentQuery.status}
        error={appointmentQuery.error}
        onRetry={appointmentQuery.reload}
      >
        {appointment && (
          <div className="card">
            <p>
              <strong>{appointment.doctorName}</strong>
            </p>
            <p className="muted">
              الموعد الحالي: {formatArabicDate(appointment.date)} —{' '}
              <span className="num">{appointment.time}</span> (رقم الحجز:{' '}
              <span className="code">{appointment.bookingNumber}</span>)
            </p>
          </div>
        )}
      </AsyncState>

      {appointmentQuery.status === 'success' && appointment && !isPending ? (
        <EmptyState
          message="لا يمكن تعديل موعد مكتمل أو ملغى. يمكنك حجز موعد جديد من صفحة الطبيب."
          action={
            <Link className="btn btn--primary" to="/">
              تصفّح التخصصات
            </Link>
          }
        />
      ) : appointmentQuery.status === 'success' &&
        isPending &&
        availabilityQuery.status === 'success' &&
        dates.length === 0 ? (
        <EmptyState message="لا توجد أوقات متاحة لنقل الموعد حاليًا. جرّب لاحقًا." />
      ) : appointmentQuery.status === 'success' && isPending ? (
        <form className="card form" onSubmit={handleSubmit} noValidate>
          <Select
            id="edit-date"
            label="التاريخ الجديد"
            required
            placeholder="اختر يومًا"
            value={draft.date}
            error={errors.date}
            disabled={appointmentQuery.status !== 'success'}
            options={dates.map((optionDate) => ({
              value: optionDate,
              label: formatArabicDate(optionDate),
            }))}
            onChange={(event) => {
              setDraft({ date: event.target.value, time: '' });
              setErrors({});
            }}
          />

          <Select
            id="edit-time"
            label="الوقت الجديد"
            required
            placeholder="اختر وقتًا"
            value={draft.time}
            error={errors.time}
            disabled={!draft.date}
            options={timesForDate.map((slot) => ({
              value: slot.startTime,
              label: slot.startTime,
            }))}
            onChange={(event) => {
              setDraft((current) => ({ ...current, time: event.target.value }));
              setErrors({});
            }}
          />

          {submit.error && (
            <p className="error" role="alert">
              {submit.error.message}
            </p>
          )}

          <div className="row">
            <Button type="submit" loading={submit.status === 'loading'}>
              {submit.status === 'loading' ? 'جارٍ الحفظ…' : 'حفظ التعديل'}
            </Button>
            <Link className="btn btn--ghost" to="/appointments">
              إلغاء التعديل
            </Link>
          </div>
        </form>
      ) : null}
    </div>
  );
}
