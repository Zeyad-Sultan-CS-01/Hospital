import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { APPOINTMENT_STATUS } from '../models/enums.js';
import {
  ACTIVE_APPOINTMENT_STATUSES,
  appointmentsApi,
  catalogApi,
  patientsApi,
} from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatArabicDate, maskPhone, todayISO } from '../utils/format.js';
import { APPOINTMENT_STATUS_LABELS } from '../utils/labels.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import DashboardSkeleton from '../components/ui/DashboardSkeleton.jsx';
import AppointmentCard from '../components/appointments/AppointmentCard.jsx';

/** Chronological sort key ("date time") for stable appointment ordering. */
const sortKey = (appointment) => `${appointment.date} ${appointment.time}`;

/**
 * Patient portal: a personalized overview of the signed-in patient's own
 * appointments, medical summary and doctor discovery shortcuts. Every query is
 * scoped to `user.id`, so only that patient's permitted data is shown.
 */
export default function DashboardPage() {
  const { user } = useAuth();
  useDocumentTitle('لوحة التحكم');

  const appointmentsQuery = useAsync(
    () => appointmentsApi.list({ patientId: user.id }),
    `dash-appointments|${user.id}`,
  );
  const patientQuery = useAsync(() => patientsApi.getById(user.id), `dash-patient|${user.id}`);
  const specialtiesQuery = useAsync(() => catalogApi.listSpecialties(), 'dash-specialties');
  const doctorsQuery = useAsync(() => catalogApi.listDoctors(), 'dash-doctors');

  const appointments = useMemo(() => appointmentsQuery.data ?? [], [appointmentsQuery.data]);
  const today = todayISO();

  const { upcoming, completed, cancelled, previous } = useMemo(() => {
    const upcomingItems = appointments
      .filter((item) => ACTIVE_APPOINTMENT_STATUSES.has(item.status) && item.date >= today)
      .sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    const completedItems = appointments.filter(
      (item) => item.status === APPOINTMENT_STATUS.COMPLETED,
    );
    const cancelledItems = appointments.filter(
      (item) => item.status === APPOINTMENT_STATUS.CANCELLED,
    );
    const previousItems = appointments
      .filter((item) => !(ACTIVE_APPOINTMENT_STATUSES.has(item.status) && item.date >= today))
      .sort((a, b) => sortKey(b).localeCompare(sortKey(a)))
      .slice(0, 3);
    return {
      upcoming: upcomingItems,
      completed: completedItems,
      cancelled: cancelledItems,
      previous: previousItems,
    };
  }, [appointments, today]);

  const nextAppointment = upcoming[0];
  const profile = patientQuery.data;
  const specialties = (specialtiesQuery.data ?? []).slice(0, 6);
  const doctors = (doctorsQuery.data ?? []).slice(0, 3);

  return (
    <div className="page">
      <PageHeader
        title={`مرحباً، ${user.name}`}
        description="نظرة سريعة على مواعيدك وملفك الطبي."
        actions={
          <Link className="btn btn--primary" to="/">
            احجز موعداً جديداً
          </Link>
        }
      />

      {appointmentsQuery.status === 'loading' && (
        <>
          <DashboardSkeleton variant="stats" />
          <DashboardSkeleton variant="cards" />
        </>
      )}

      {appointmentsQuery.status === 'error' && (
        <ErrorState
          message={appointmentsQuery.error?.message ?? 'تعذّر تحميل المواعيد.'}
          onRetry={appointmentsQuery.reload}
        />
      )}

      {appointmentsQuery.status === 'success' && (
        <>
          <div className="stat-grid">
            <StatCard label="المواعيد القادمة" value={upcoming.length} tone="info" />
            <StatCard label="تم الكشف" value={completed.length} tone="success" />
            <StatCard label="ملغاة" value={cancelled.length} tone="danger" />
            <StatCard label="إجمالي المواعيد" value={appointments.length} tone="primary" />
          </div>

          <div className="dash-columns">
            <div className="dash-stack">
              <section aria-labelledby="next-appointment-heading">
                <SectionHeader id="next-appointment-heading" title="الموعد القادم" />
                {nextAppointment ? (
                  <AppointmentCard
                    appointment={nextAppointment}
                    actions={
                      <Link className="btn btn--secondary" to="/appointments">
                        إدارة المواعيد
                      </Link>
                    }
                  />
                ) : (
                  <div className="card">
                    <EmptyState
                      message="لا يوجد موعد قادم."
                      action={
                        <Link className="btn btn--primary" to="/">
                          احجز الآن
                        </Link>
                      }
                    />
                  </div>
                )}
              </section>

              <section aria-labelledby="previous-heading">
                <SectionHeader
                  id="previous-heading"
                  title="المواعيد السابقة"
                  actions={
                    <Link className="btn btn--ghost" to="/appointments">
                      عرض الكل
                    </Link>
                  }
                />
                {previous.length > 0 ? (
                  <div className="grid grid--cards">
                    {previous.map((appointment) => (
                      <AppointmentCard key={appointment.id} appointment={appointment} />
                    ))}
                  </div>
                ) : (
                  <div className="card">
                    <EmptyState message="لا توجد مواعيد سابقة." />
                  </div>
                )}
              </section>
            </div>

            <div className="dash-stack">
              <section aria-labelledby="quick-actions-heading">
                <SectionHeader id="quick-actions-heading" title="إجراءات سريعة" />
                <div className="card">
                  <div className="quick-actions">
                    <Link className="quick-action" to="/">
                      احجز موعداً
                      <span className="muted">تصفّح الأطباء والتخصصات</span>
                    </Link>
                    <Link className="quick-action" to="/appointments">
                      مواعيدي
                      <span className="muted">عرض وإدارة الحجوزات</span>
                    </Link>
                    <Link className="quick-action" to="/record">
                      ملفي الطبي
                      <span className="muted">البيانات وسجل الزيارات</span>
                    </Link>
                  </div>
                </div>
              </section>

              <section aria-labelledby="profile-heading">
                <SectionHeader id="profile-heading" title="معلومات الحساب" />
                <div className="card">
                  {patientQuery.status === 'loading' && <DashboardSkeleton variant="table" />}
                  {patientQuery.status === 'error' && (
                    <ErrorState
                      message={patientQuery.error?.message}
                      onRetry={patientQuery.reload}
                    />
                  )}
                  {profile && (
                    <dl className="record__list">
                      <div>
                        <dt>الاسم</dt>
                        <dd>{profile.name}</dd>
                      </div>
                      <div>
                        <dt>الهاتف</dt>
                        <dd>
                          <bdi dir="ltr">{maskPhone(profile.phone)}</bdi>
                        </dd>
                      </div>
                      <div>
                        <dt>العمر</dt>
                        <dd>{profile.age}</dd>
                      </div>
                    </dl>
                  )}
                </div>
              </section>

              <section aria-labelledby="record-summary-heading">
                <SectionHeader
                  id="record-summary-heading"
                  title="ملخص الملف الطبي"
                  actions={
                    <Link className="btn btn--ghost" to="/record">
                      عرض الملف
                    </Link>
                  }
                />
                <div className="card">
                  {profile ? (
                    <dl className="record__list">
                      <div>
                        <dt>فصيلة الدم</dt>
                        <dd>
                          <bdi dir="ltr">{profile.bloodType || 'غير محدد'}</bdi>
                        </dd>
                      </div>
                      <div>
                        <dt>ملاحظات</dt>
                        <dd>{profile.notes || 'لا توجد'}</dd>
                      </div>
                      <div>
                        <dt>حالة الموعد القادم</dt>
                        <dd>
                          {nextAppointment
                            ? APPOINTMENT_STATUS_LABELS[nextAppointment.status]
                            : 'لا يوجد'}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="muted">جارٍ تحميل البيانات…</p>
                  )}
                </div>
              </section>

              <section aria-labelledby="discovery-heading">
                <SectionHeader id="discovery-heading" title="اكتشف الأطباء" />
                <div className="card dash-stack">
                  {specialties.length > 0 && (
                    <div className="chips">
                      {specialties.map((specialty) => (
                        <Link
                          key={specialty.id}
                          className="chip"
                          to={`/specialties/${specialty.id}`}
                        >
                          {specialty.name}
                        </Link>
                      ))}
                    </div>
                  )}
                  <ul className="mini-list">
                    {doctors.map((doctor) => (
                      <li key={doctor.id}>
                        <Link className="mini-list__item" to={`/doctors/${doctor.id}`}>
                          <span>{doctor.name}</span>
                          <span className="muted">
                            {doctor.title} · رسوم الكشف {doctor.consultationFee} ج.م
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {specialties.length === 0 && doctors.length === 0 && (
                    <EmptyState message="لا توجد بيانات للعرض." />
                  )}
                </div>
              </section>

              {previous[0] && (
                <p className="muted dash-note">
                  آخر موعد مسجّل: {formatArabicDate(previous[0].date)} — {previous[0].doctorName}
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
