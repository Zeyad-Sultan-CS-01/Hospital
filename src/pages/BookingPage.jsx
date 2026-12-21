import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { appointmentsApi, catalogApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import Button from '../components/ui/Button.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import Rating from '../components/ui/Rating.jsx';
import Icon from '../components/ui/Icon.jsx';
import Stepper from '../components/ui/Stepper.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import AppointmentQrCode from '../components/appointments/AppointmentQrCode.jsx';
import { formatArabicDate, todayISO } from '../utils/format.js';
import { groupUpcomingSlotsByDate } from '../utils/slots.js';
import { isValidEgyptianMobile, EGYPTIAN_MOBILE_ERROR } from '../utils/phone.js';

const STEPS = [
  { label: 'التخصص' },
  { label: 'الطبيب' },
  { label: 'التاريخ' },
  { label: 'الوقت' },
  { label: 'بيانات المريض' },
  { label: 'ملاحظات' },
  { label: 'المراجعة والتأكيد' },
];

/** Steps that gate the review screen; index + 1 matches the stepper position. */
const REVIEWABLE_STEPS = [1, 2, 3, 4, 5];
const INVALID_LINK_DATE_MESSAGE = 'التاريخ المطلوب غير متاح، اختر موعدًا آخر';

/**
 * Multi-step patient booking journey:
 * specialty → doctor → date → slot → patient info → notes → review → confirm,
 * ending in a confirmation screen with a unique booking reference.
 *
 * Availability comes from the mock API (only open, future slots are offered) and
 * every booking goes through `appointmentsApi.create`, which enforces the
 * conflict / past-date / uniqueness rules in the service layer.
 */
export default function BookingPage() {
  const { doctorId: routeDoctorId } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  useDocumentTitle('حجز موعد');

  const initialDate = searchParams.get('date') ?? '';
  const initialTime = searchParams.get('time') ?? '';
  const isInitialDatePast = Boolean(initialDate) && initialDate < todayISO();
  const safeInitialDate = isInitialDatePast ? '' : initialDate;
  const safeInitialTime = isInitialDatePast ? '' : initialTime;

  const specialtiesQuery = useAsync(() => catalogApi.listSpecialties(), 'booking-specialties');
  const doctorsQuery = useAsync(() => catalogApi.listDoctors(), 'booking-doctors');

  const [step, setStep] = useState(() =>
    safeInitialTime ? 5 : safeInitialDate ? 4 : isInitialDatePast ? 3 : 1,
  );
  const [specialtyId, setSpecialtyId] = useState('');
  const [doctorId, setDoctorId] = useState(routeDoctorId ?? '');
  const [date, setDate] = useState(safeInitialDate);
  const [time, setTime] = useState(safeInitialTime);
  const [linkNotice, setLinkNotice] = useState(() =>
    isInitialDatePast ? INVALID_LINK_DATE_MESSAGE : '',
  );
  const checkedInitialSlotRef = useRef(false);
  const [patientName, setPatientName] = useState(user?.name ?? '');
  const [patientPhone, setPatientPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [submit, setSubmit] = useState({ status: 'idle', error: null });
  const [created, setCreated] = useState(null);

  const allSpecialties = useMemo(() => specialtiesQuery.data ?? [], [specialtiesQuery.data]);
  const allDoctors = useMemo(() => doctorsQuery.data ?? [], [doctorsQuery.data]);
  const doctorsReady = doctorsQuery.status === 'success';

  // Seed the specialty from the doctor that was opened, once doctors load.
  useEffect(() => {
    if (specialtyId || !doctorsReady) return;
    const doctor = allDoctors.find((item) => item.id === routeDoctorId);
    if (doctor) setSpecialtyId(doctor.specialtyId);
  }, [specialtyId, doctorsReady, allDoctors, routeDoctorId]);

  const availabilityQuery = useAsync(
    () => (doctorId ? catalogApi.listDoctorAvailability(doctorId) : Promise.resolve([])),
    `booking-availability|${doctorId}`,
  );

  const grouped = useMemo(
    () => groupUpcomingSlotsByDate(availabilityQuery.data),
    [availabilityQuery.data],
  );
  const dates = useMemo(() => grouped.map(([groupDate]) => groupDate), [grouped]);
  const timesForDate = useMemo(
    () => grouped.find(([groupDate]) => groupDate === date)?.[1] ?? [],
    [grouped, date],
  );

  useEffect(() => {
    if (
      checkedInitialSlotRef.current ||
      !safeInitialDate ||
      availabilityQuery.status !== 'success'
    ) {
      return;
    }
    checkedInitialSlotRef.current = true;
    const matchingGroup = grouped.find(([groupDate]) => groupDate === safeInitialDate);
    const slotAvailable =
      Boolean(matchingGroup) &&
      (!safeInitialTime || matchingGroup[1].some((slot) => slot.startTime === safeInitialTime));
    if (!slotAvailable) {
      setDate('');
      setTime('');
      setStep(3);
      setLinkNotice(INVALID_LINK_DATE_MESSAGE);
    }
  }, [availabilityQuery.status, grouped, safeInitialDate, safeInitialTime]);

  const selectedSpecialty = useMemo(
    () => allSpecialties.find((item) => item.id === specialtyId) ?? null,
    [allSpecialties, specialtyId],
  );
  const selectedDoctor = useMemo(
    () => allDoctors.find((item) => item.id === doctorId) ?? null,
    [allDoctors, doctorId],
  );
  const doctorsForSpecialty = useMemo(
    () => allDoctors.filter((doctor) => doctor.specialtyId === specialtyId),
    [allDoctors, specialtyId],
  );

  /** Field-level rules for the reviewed step, cumulative up to `through`. */
  const validateThrough = (through) => {
    const next = {};
    if (through >= 1 && !specialtyId) next.specialtyId = 'يرجى اختيار التخصص.';
    if (through >= 2 && !doctorId) next.doctorId = 'يرجى اختيار الطبيب.';
    if (through >= 3 && !date) next.date = 'يرجى اختيار تاريخ الموعد.';
    if (through >= 4 && (!time || !timesForDate.some((slot) => slot.startTime === time))) {
      next.time = 'يرجى اختيار وقت متاح من القائمة.';
    }
    if (through >= 5) {
      if (!patientName.trim()) next.patientName = 'يرجى إدخال اسم المريض.';
      if (!patientPhone.trim()) next.patientPhone = 'يرجى إدخال رقم الهاتف.';
      else if (!isValidEgyptianMobile(patientPhone)) {
        next.patientPhone = EGYPTIAN_MOBILE_ERROR;
      }
    }
    return next;
  };

  const goNext = () => {
    const stepErrors = validateThrough(step);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) {
      const firstInvalid = REVIEWABLE_STEPS.find(
        (candidate) => candidate <= step && Object.keys(validateThrough(candidate)).length > 0,
      );
      if (firstInvalid && firstInvalid < step) setStep(firstInvalid);
      return;
    }
    setStep((current) => Math.min(current + 1, STEPS.length));
  };

  const goBack = () => {
    setErrors({});
    setStep((current) => Math.max(current - 1, 1));
  };

  const handleConfirm = async () => {
    if (submit.status === 'loading') return;

    const firstInvalid = REVIEWABLE_STEPS.find(
      (candidate) => Object.keys(validateThrough(candidate)).length > 0,
    );
    if (firstInvalid) {
      setErrors(validateThrough(firstInvalid));
      setStep(firstInvalid);
      return;
    }

    setErrors({});
    setSubmit({ status: 'loading', error: null });
    try {
      const appointment = await appointmentsApi.create({
        patientId: user?.id ?? 'guest',
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim(),
        doctorId,
        doctorName: selectedDoctor?.name ?? '',
        specialtyId,
        date,
        time,
        notes: notes.trim(),
      });
      setCreated(appointment);
      setSubmit({ status: 'idle', error: null });
    } catch (error) {
      setSubmit({ status: 'error', error });
      // The slot may have just been taken — refresh so it disappears from step 4.
      availabilityQuery.reload();
    }
  };

  if (created) {
    return (
      <div className="page page--narrow">
        <div className="card confirmation">
          <span className="confirmation__icon" aria-hidden="true">
            <Icon name="checkCircle" size={34} />
          </span>
          <h1>تم تأكيد حجزك</h1>
          <p className="muted">يرجى الاحتفاظ برقم الحجز والوصول قبل الموعد بعشر دقائق.</p>

          <div className="confirmation__reference">
            <span className="muted">رقم الحجز</span>
            <strong className="confirmation__code">{created.bookingNumber}</strong>
          </div>

          <dl className="summary-list">
            <div>
              <dt>الطبيب</dt>
              <dd>{created.doctorName}</dd>
            </div>
            <div>
              <dt>التاريخ</dt>
              <dd>{formatArabicDate(created.date)}</dd>
            </div>
            <div>
              <dt>الوقت</dt>
              <dd>
                <span className="num">{created.time}</span>
              </dd>
            </div>
            <div>
              <dt>اسم المريض</dt>
              <dd>{created.patientName}</dd>
            </div>
            {created.patientPhone && (
              <div>
                <dt>رقم الهاتف</dt>
                <dd>
                  <span className="num">
                    <bdi dir="ltr">{created.patientPhone}</bdi>
                  </span>
                </dd>
              </div>
            )}
          </dl>

          <AppointmentQrCode appointment={created} />

          <div className="row">
            <Link className="btn btn--primary" to="/appointments">
              مواعيدي
            </Link>
            <Link className="btn btn--secondary" to="/">
              العودة للتخصصات
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <Select
            id="book-specialty"
            label="التخصص"
            required
            placeholder="اختر التخصص"
            value={specialtyId}
            error={errors.specialtyId}
            options={allSpecialties.map((specialty) => ({
              value: specialty.id,
              label: specialty.name,
            }))}
            onChange={(event) => {
              setSpecialtyId(event.target.value);
              setDoctorId('');
              setDate('');
              setTime('');
              setErrors({});
            }}
          />
        );

      case 2:
        return (
          <>
            {doctorsForSpecialty.length === 0 ? (
              <p className="muted">لا يوجد أطباء متاحون في هذا التخصص.</p>
            ) : (
              <Select
                id="book-doctor"
                label="الطبيب"
                required
                placeholder="اختر الطبيب"
                value={doctorId}
                error={errors.doctorId}
                options={doctorsForSpecialty.map((doctor) => ({
                  value: doctor.id,
                  label: `${doctor.name} — ${doctor.title}`,
                }))}
                onChange={(event) => {
                  setDoctorId(event.target.value);
                  setDate('');
                  setTime('');
                  setErrors({});
                }}
              />
            )}

            {selectedDoctor && (
              <div className="card doctor-header">
                <Avatar
                  name={selectedDoctor.name}
                  src={selectedDoctor.photoUrl}
                  doctorId={selectedDoctor.id}
                  fallbackSrc="/doctor-placeholder.svg"
                />
                <div className="doctor-header__body">
                  <div className="doctor-header__badges">
                    <h3>{selectedDoctor.name}</h3>
                    <Rating value={selectedDoctor.rating} />
                  </div>
                  <p className="doctor-card__meta">
                    {selectedDoctor.experienceYears != null && (
                      <span>خبرة {selectedDoctor.experienceYears} سنة</span>
                    )}
                    {selectedDoctor.consultationFee != null && (
                      <span>رسوم الكشف: {selectedDoctor.consultationFee} ج.م</span>
                    )}
                  </p>
                </div>
              </div>
            )}
          </>
        );

      case 3:
        if (availabilityQuery.status === 'loading') return <LoadingState />;
        if (availabilityQuery.status === 'error') {
          return (
            <ErrorState
              message={availabilityQuery.error?.message ?? 'تعذّر تحميل الأوقات المتاحة.'}
              onRetry={availabilityQuery.reload}
            />
          );
        }
        if (dates.length === 0) {
          return <p className="muted">لا توجد أيام متاحة لهذا الطبيب حاليًا.</p>;
        }
        return (
          <Select
            id="book-date"
            label="التاريخ"
            required
            placeholder="اختر اليوم"
            value={date}
            error={errors.date}
            options={dates.map((optionDate) => ({
              value: optionDate,
              label: formatArabicDate(optionDate),
            }))}
            onChange={(event) => {
              setDate(event.target.value);
              setTime('');
              setLinkNotice('');
              setErrors({});
            }}
          />
        );

      case 4:
        if (availabilityQuery.status === 'loading') return <LoadingState />;
        if (availabilityQuery.status === 'error') {
          return (
            <ErrorState
              message={availabilityQuery.error?.message ?? 'تعذّر تحميل الأوقات المتاحة.'}
              onRetry={availabilityQuery.reload}
            />
          );
        }
        if (timesForDate.length === 0) {
          return <p className="muted">لا توجد أوقات متاحة في هذا اليوم. اختر يومًا آخر.</p>;
        }
        return (
          <div className="field">
            <span className="field__label">الوقت المتاح</span>
            <div className="slot-grid">
              {timesForDate.map((slot) => {
                const selected = slot.startTime === time;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    className={`slot-button ${selected ? 'slot-button--selected' : ''}`.trim()}
                    aria-pressed={selected}
                    onClick={() => {
                      setTime(slot.startTime);
                      setLinkNotice('');
                      setErrors({});
                    }}
                  >
                    {slot.startTime}
                  </button>
                );
              })}
            </div>
            {errors.time && (
              <p className="field__error" role="alert">
                {errors.time}
              </p>
            )}
          </div>
        );

      case 5:
        return (
          <>
            <Input
              id="book-name"
              label="اسم المريض"
              required
              autoComplete="name"
              value={patientName}
              error={errors.patientName}
              onChange={(event) => setPatientName(event.target.value)}
            />
            <Input
              id="book-phone"
              label="رقم الهاتف"
              type="tel"
              inputMode="tel"
              required
              autoComplete="tel"
              hint="مثال: 01012345678"
              value={patientPhone}
              error={errors.patientPhone}
              onChange={(event) => setPatientPhone(event.target.value)}
            />
          </>
        );

      case 6:
        return (
          <div className="field">
            <label htmlFor="book-notes">ملاحظات (اختياري)</label>
            <textarea
              id="book-notes"
              rows={4}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="أي معلومات تودّ إخبار الطبيب بها…"
            />
          </div>
        );

      case 7:
      default:
        return (
          <>
            <dl className="summary-list">
              <div>
                <dt>التخصص</dt>
                <dd>{selectedSpecialty?.name ?? '—'}</dd>
              </div>
              <div>
                <dt>الطبيب</dt>
                <dd>{selectedDoctor?.name ?? '—'}</dd>
              </div>
              <div>
                <dt>التاريخ</dt>
                <dd>{formatArabicDate(date)}</dd>
              </div>
              <div>
                <dt>الوقت</dt>
                <dd>{time}</dd>
              </div>
              <div>
                <dt>اسم المريض</dt>
                <dd>{patientName}</dd>
              </div>
              <div>
                <dt>رقم الهاتف</dt>
                <dd>
                  <bdi dir="ltr">{patientPhone}</bdi>
                </dd>
              </div>
              {notes.trim() && (
                <div>
                  <dt>ملاحظات</dt>
                  <dd>{notes}</dd>
                </div>
              )}
              {selectedDoctor?.consultationFee != null && (
                <div>
                  <dt>رسوم الكشف</dt>
                  <dd>{selectedDoctor.consultationFee} ج.م</dd>
                </div>
              )}
            </dl>

            <p className="muted">
              بتأكيد الحجز يتم حجز الوقت لصالحك، ولا يمكن تكرار الحجز في نفس الوقت.
            </p>

            {submit.error && (
              <p className="error" role="alert">
                {submit.error.message}
                <Button
                  variant="ghost"
                  onClick={() => {
                    setSubmit({ status: 'idle', error: null });
                    setTime('');
                    setStep(4);
                  }}
                >
                  اختيار وقت آخر
                </Button>
              </p>
            )}
          </>
        );
    }
  };

  const isLastStep = step === STEPS.length;

  return (
    <div className="page page--narrow">
      <nav className="breadcrumb" aria-label="مسار التنقّل">
        <Link className="link-back" to={`/doctors/${routeDoctorId}`}>
          <Icon name="arrowRight" />
          <span>رجوع إلى الطبيب</span>
        </Link>
      </nav>

      <header className="page-header">
        <h1>حجز موعد</h1>
        <p className="muted">أكمل الخطوات التالية لإتمام الحجز.</p>
      </header>

      <Stepper steps={STEPS} current={step} onSelect={(target) => setStep(target)} />

      <form
        className="card form wizard__panel"
        onSubmit={(event) => {
          event.preventDefault();
          if (isLastStep) handleConfirm();
          else goNext();
        }}
        noValidate
      >
        <h2 className="sr-only">{STEPS[step - 1].label}</h2>

        {linkNotice && (
          <p className="field__error" role="alert">
            {linkNotice}
          </p>
        )}

        {submit.error && !isLastStep && (
          <p className="error" role="alert">
            {submit.error.message}
          </p>
        )}

        {renderStep()}

        <div className="wizard__actions">
          <Button variant="ghost" onClick={goBack} disabled={step === 1}>
            السابق
          </Button>
          <span className="wizard__spacer" />
          {isLastStep ? (
            <Button type="submit" loading={submit.status === 'loading'}>
              {submit.status === 'loading' ? 'جارٍ تأكيد الحجز…' : 'تأكيد الحجز'}
            </Button>
          ) : (
            <Button type="submit">التالي</Button>
          )}
        </div>
      </form>
    </div>
  );
}
