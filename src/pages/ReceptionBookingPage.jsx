import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { appointmentsApi, catalogApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import Icon from '../components/ui/Icon.jsx';
import { formatArabicDate, todayISO } from '../utils/format.js';
import { groupUpcomingSlotsByDate } from '../utils/slots.js';

const EMPTY_FORM = {
  patientName: '',
  patientPhone: '',
  specialtyId: '',
  doctorId: '',
  date: '',
  time: '',
  notes: '',
};

/**
 * Reception: register a walk-in / phone booking on behalf of a patient.
 * Validation messages mirror the patient booking wizard; only the conflict and
 * past-date rules live in the service (`appointmentsApi.create`).
 */
export default function ReceptionBookingPage() {
  useDocumentTitle('حجز موعد يدوي');
  const navigate = useNavigate();
  const specialtiesQuery = useAsync(() => catalogApi.listSpecialties(), 'reception-specialties');
  const doctorsQuery = useAsync(() => catalogApi.listDoctors(), 'reception-doctors');

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submit, setSubmit] = useState({ status: 'idle', error: null });

  const doctorsForSpecialty = useMemo(
    () =>
      (doctorsQuery.data ?? []).filter(
        (doctor) => !form.specialtyId || doctor.specialtyId === form.specialtyId,
      ),
    [doctorsQuery.data, form.specialtyId],
  );

  const availabilityQuery = useAsync(
    () => (form.doctorId ? catalogApi.listDoctorAvailability(form.doctorId) : Promise.resolve([])),
    `reception-availability|${form.doctorId}`,
  );
  const grouped = useMemo(
    () => groupUpcomingSlotsByDate(availabilityQuery.data),
    [availabilityQuery.data],
  );
  const dates = useMemo(() => grouped.map(([date]) => date), [grouped]);
  const timesForDate = useMemo(
    () => grouped.find(([date]) => date === form.date)?.[1] ?? [],
    [grouped, form.date],
  );

  const selectedDoctor = (doctorsQuery.data ?? []).find((doctor) => doctor.id === form.doctorId);

  const setField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.patientName.trim()) next.patientName = 'يرجى إدخال اسم المريض.';

    const digits = form.patientPhone.replace(/\D/g, '');
    if (!digits) next.patientPhone = 'يرجى إدخال رقم الهاتف.';
    else if (digits.length < 9 || digits.length > 10) {
      next.patientPhone = 'رقم الهاتف غير صحيح (من 9 إلى 10 أرقام).';
    }

    if (!form.doctorId) next.doctorId = 'يرجى اختيار الطبيب.';
    if (!form.date) next.date = 'يرجى اختيار تاريخ الموعد.';
    if (!form.time || !timesForDate.some((slot) => slot.startTime === form.time)) {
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
      const appointment = await appointmentsApi.create({
        patientId: 'walkin',
        patientName: form.patientName.trim(),
        patientPhone: form.patientPhone.trim(),
        doctorId: form.doctorId,
        doctorName: selectedDoctor?.name ?? '',
        specialtyId: selectedDoctor?.specialtyId ?? '',
        date: form.date,
        time: form.time,
        notes: form.notes.trim(),
      });
      const range = appointment.date > todayISO() ? 'upcoming' : 'today';
      navigate(`/reception?view=${range}`, {
        replace: true,
        state: { createdAppointment: appointment },
      });
    } catch (error) {
      setSubmit({ status: 'error', error });
      // The slot may have just been taken — refresh and clear the stale time.
      availabilityQuery.reload();
      setForm((prev) => ({ ...prev, time: '' }));
    }
  };

  return (
    <div className="page page--narrow">
      <nav className="breadcrumb" aria-label="مسار التنقّل">
        <Link className="link-back" to="/reception">
          <Icon name="arrowRight" />
          <span>جدول اليوم</span>
        </Link>
      </nav>

      <header className="page-header">
        <h1>حجز موعد يدوي</h1>
        <p className="muted">تسجيل حجز هاتفي أو حضوري لمراجع لدى الاستقبال.</p>
      </header>

      {(specialtiesQuery.status === 'loading' ||
        doctorsQuery.status === 'loading' ||
        availabilityQuery.status === 'loading') && <LoadingState message="جارٍ تحميل البيانات…" />}

      {(specialtiesQuery.status === 'error' || doctorsQuery.status === 'error') && (
        <ErrorState
          message="تعذّر تحميل قوائم التخصصات والأطباء."
          onRetry={() => {
            specialtiesQuery.reload();
            doctorsQuery.reload();
          }}
        />
      )}

      <form className="card form" onSubmit={handleSubmit} noValidate>
        <Input
          id="rb-name"
          label="اسم المريض"
          required
          autoComplete="off"
          value={form.patientName}
          error={errors.patientName}
          onChange={setField('patientName')}
        />

        <Input
          id="rb-phone"
          label="رقم الهاتف"
          type="tel"
          inputMode="tel"
          required
          hint="مثال: 0512345678"
          value={form.patientPhone}
          error={errors.patientPhone}
          onChange={setField('patientPhone')}
        />

        <Select
          id="rb-specialty"
          label="التخصص"
          placeholder="كل التخصصات"
          value={form.specialtyId}
          options={(specialtiesQuery.data ?? []).map((specialty) => ({
            value: specialty.id,
            label: specialty.name,
          }))}
          onChange={(event) =>
            setForm((prev) => ({
              ...prev,
              specialtyId: event.target.value,
              doctorId: '',
              date: '',
              time: '',
            }))
          }
        />

        <Select
          id="rb-doctor"
          label="الطبيب"
          required
          placeholder="اختر طبيبًا"
          value={form.doctorId}
          error={errors.doctorId}
          disabled={doctorsForSpecialty.length === 0}
          options={doctorsForSpecialty.map((doctor) => ({
            value: doctor.id,
            label: `${doctor.name} — ${doctor.title}`,
          }))}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, doctorId: event.target.value, date: '', time: '' }))
          }
        />

        <Select
          id="rb-date"
          label="التاريخ"
          required
          placeholder="اختر يومًا"
          value={form.date}
          error={errors.date}
          disabled={!form.doctorId}
          options={dates.map((date) => ({ value: date, label: formatArabicDate(date) }))}
          onChange={(event) => setForm((prev) => ({ ...prev, date: event.target.value, time: '' }))}
        />

        <Select
          id="rb-time"
          label="الوقت"
          required
          placeholder="اختر وقتًا"
          value={form.time}
          error={errors.time}
          disabled={!form.date}
          options={timesForDate.map((slot) => ({ value: slot.startTime, label: slot.startTime }))}
          onChange={setField('time')}
        />

        <div className="field">
          <label htmlFor="rb-notes">ملاحظات (اختياري)</label>
          <textarea id="rb-notes" rows={3} value={form.notes} onChange={setField('notes')} />
        </div>

        {submit.error && (
          <p className="error" role="alert">
            {submit.error.message}
          </p>
        )}

        <Button type="submit" loading={submit.status === 'loading'}>
          {submit.status === 'loading' ? 'جارٍ التسجيل…' : 'تسجيل الحجز'}
        </Button>
      </form>
    </div>
  );
}
