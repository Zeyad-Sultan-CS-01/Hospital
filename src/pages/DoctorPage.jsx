import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ROLES } from '../models/enums.js';
import { catalogApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import AsyncState from '../components/ui/AsyncState.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import Rating from '../components/ui/Rating.jsx';
import Icon from '../components/ui/Icon.jsx';
import { formatArabicDateShort } from '../utils/format.js';
import { groupUpcomingSlotsByDate } from '../utils/slots.js';
import { specialtyIconName } from '../utils/labels.js';

/**
 * Doctor profile: identity, specialty, experience, fee, rating (when available)
 * and upcoming bookable slots. Slots already in the past are never shown.
 */
export default function DoctorPage() {
  const { doctorId } = useParams();
  const { role, isAuthenticated } = useAuth();
  const canBook = role === ROLES.PATIENT;

  const doctorQuery = useAsync(() => catalogApi.getDoctorById(doctorId), `doctor|${doctorId}`);
  const doctor = doctorQuery.data;
  const specialtyId = doctor?.specialtyId;

  const specialtyQuery = useAsync(
    () => (specialtyId ? catalogApi.getSpecialtyById(specialtyId) : Promise.resolve(null)),
    `doctor-specialty|${specialtyId ?? ''}`,
  );
  const availabilityQuery = useAsync(
    () => catalogApi.listDoctorAvailability(doctorId),
    `availability|${doctorId}`,
  );

  const specialty = specialtyQuery.data;
  const grouped = useMemo(
    () => groupUpcomingSlotsByDate(availabilityQuery.data),
    [availabilityQuery.data],
  );
  const firstSlot = grouped[0]?.[1]?.[0];

  useDocumentTitle(doctor?.name ?? 'طبيب');

  const bookHref = firstSlot
    ? `/doctors/${doctorId}/book?date=${firstSlot.date}&time=${firstSlot.startTime}`
    : `/doctors/${doctorId}/book`;

  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="مسار التنقّل">
        <Link className="link-back" to="/">
          <Icon name="arrowRight" />
          <span>التخصصات</span>
        </Link>
      </nav>

      <AsyncState
        status={doctorQuery.status}
        error={doctorQuery.error}
        onRetry={doctorQuery.reload}
      >
        {doctor && (
          <header className="card doctor-header">
            <Avatar
              name={doctor.name}
              src={doctor.photoUrl}
              doctorId={doctor.id}
              fallbackSrc="/doctor-placeholder.svg"
              size={72}
            />

            <div className="doctor-header__body">
              <div className="doctor-header__badges">
                <h1>{doctor.name}</h1>
                <Rating value={doctor.rating} />
              </div>

              {doctor.title && <p className="muted">{doctor.title}</p>}

              {specialty && (
                <p className="doctor-card__meta">
                  <span>
                    <Icon name={specialtyIconName(specialty.id)} size={15} />
                    {specialty.name}
                  </span>
                </p>
              )}

              {doctor.bio && <p>{doctor.bio}</p>}

              <dl className="fact-list">
                {doctor.experienceYears != null && (
                  <div>
                    <dt>الخبرة</dt>
                    <dd>{doctor.experienceYears} سنة</dd>
                  </div>
                )}
                {doctor.consultationFee != null && (
                  <div>
                    <dt>رسوم الكشف</dt>
                    <dd>{doctor.consultationFee} ج.م</dd>
                  </div>
                )}
                {specialty && (
                  <div>
                    <dt>التخصص</dt>
                    <dd>{specialty.name}</dd>
                  </div>
                )}
              </dl>
            </div>

            {canBook && (
              <div className="doctor-header__actions">
                <Link className="btn btn--primary" to={bookHref}>
                  <Icon name="calendar" size={16} />
                  احجز موعد
                </Link>
              </div>
            )}
          </header>
        )}
      </AsyncState>

      <section aria-labelledby="availability-heading">
        <SectionHeader
          id="availability-heading"
          title="الأوقات المتاحة"
          description={
            canBook ? 'اختر وقتًا متاحًا للحجز مباشرة.' : 'عرض الأوقات المتاحة خلال الأيام القادمة.'
          }
        />

        {!canBook && (
          <p className="muted">
            {isAuthenticated ? 'الحجز متاح لحساب المريض فقط.' : 'سجّل الدخول كمريض للحجز: '}
            {!isAuthenticated && <Link to="/login">تسجيل الدخول</Link>}
          </p>
        )}

        <AsyncState
          status={availabilityQuery.status}
          error={availabilityQuery.error}
          isEmpty={grouped.length === 0}
          emptyMessage="لا توجد أوقات متاحة خلال الأيام القادمة."
          onRetry={availabilityQuery.reload}
        >
          <div className="availability">
            {grouped.map(([date, slots]) => (
              <div key={date} className="availability__day">
                <h3>{formatArabicDateShort(date)}</h3>
                <div className="slots">
                  {slots.map((slot) =>
                    canBook ? (
                      <Link
                        key={slot.id}
                        className="slot"
                        to={`/doctors/${doctorId}/book?date=${slot.date}&time=${slot.startTime}`}
                      >
                        {slot.startTime}
                      </Link>
                    ) : (
                      <span key={slot.id} className="slot slot--disabled">
                        {slot.startTime}
                      </span>
                    ),
                  )}
                </div>
              </div>
            ))}
          </div>
        </AsyncState>
      </section>
    </div>
  );
}
