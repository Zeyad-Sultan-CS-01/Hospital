import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { APPOINTMENT_STATUS, APPOINTMENT_STATUS_VALUES } from '../models/enums.js';
import { appointmentsApi, catalogApi } from '../services/mockApi.js';
import { clinicWorkflow } from '../services/clinicWorkflow.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { formatArabicDate, todayISO } from '../utils/format.js';
import { APPOINTMENT_STATUS_LABELS } from '../utils/labels.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Select from '../components/ui/Select.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import DashboardSkeleton from '../components/ui/DashboardSkeleton.jsx';
import Icon from '../components/ui/Icon.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import ReceptionAppointmentsPanel from '../components/reception/ReceptionAppointmentsPanel.jsx';

const STATUS_OPTIONS = APPOINTMENT_STATUS_VALUES.map((value) => ({
  value,
  label: APPOINTMENT_STATUS_LABELS[value],
}));
const EMPTY_APPOINTMENTS = [];

async function loadReceptionData(date) {
  const [appointments, doctors] = await Promise.all([
    appointmentsApi.list(),
    catalogApi.listDoctors(),
  ]);
  const queuePairs = await Promise.all(
    doctors.map(async (doctor) => [
      doctor.id,
      await clinicWorkflow.getWaitingQueue(doctor.id, { date }),
    ]),
  );
  return { appointments, doctors, queues: Object.fromEntries(queuePairs) };
}

/**
 * Reception workspace for the current day: today's counters, the day's
 * appointment table, instant search / status filters and a manual-booking
 * shortcut. Past and upcoming bookings live in the archive page.
 */
export default function ReceptionSchedulePage() {
  useDocumentTitle('لوحة الاستقبال');
  const date = todayISO();
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const debounced = useDebouncedValue(search);

  const query = useAsync(() => loadReceptionData(date), `reception-appointments|${date}`);
  const allAppointments = query.data?.appointments ?? EMPTY_APPOINTMENTS;
  const doctors = query.data?.doctors ?? [];
  const queues = query.data?.queues ?? {};

  const todayAppointments = useMemo(
    () =>
      allAppointments
        .filter((item) => item.date === date)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [allAppointments, date],
  );
  const todayStats = useMemo(
    () => ({
      total: todayAppointments.length,
      confirmed: todayAppointments.filter((item) => item.status === APPOINTMENT_STATUS.CONFIRMED)
        .length,
      checkedIn: todayAppointments.filter((item) => item.status === APPOINTMENT_STATUS.CHECKED_IN)
        .length,
      waiting: todayAppointments.filter((item) => item.status === APPOINTMENT_STATUS.WAITING)
        .length,
      completed: todayAppointments.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED)
        .length,
    }),
    [todayAppointments],
  );

  const rows = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    return todayAppointments.filter((item) => {
      const statusOk = !status || item.status === status;
      const searchOk =
        !q ||
        [item.patientName, item.bookingNumber, item.patientPhone].some((value) =>
          String(value ?? '')
            .toLowerCase()
            .includes(q),
        );
      return statusOk && searchOk;
    });
  }, [todayAppointments, debounced, status]);

  return (
    <div className="page reception-page">
      <PageHeader
        title="لوحة الاستقبال"
        description={`${formatArabicDate(date)} — إدارة الوصول والمواعيد وقوائم انتظار الأطباء.`}
        actions={
          <>
            <Link className="btn btn--ghost" to="/reception/archive">
              <Icon name="archive" />
              الأرشيف
            </Link>
            <Link className="btn btn--primary" to="/reception/book">
              <Icon name="plus" />
              حجز يدوي
            </Link>
          </>
        }
      />

      {query.status === 'loading' && (
        <>
          <DashboardSkeleton variant="stats" />
          <DashboardSkeleton variant="table" />
        </>
      )}

      {query.status === 'error' && (
        <ErrorState
          message={query.error?.message ?? 'تعذّر تحميل مواعيد اليوم.'}
          onRetry={query.reload}
        />
      )}

      {query.status === 'success' && (
        <>
          {location.state?.createdAppointment && (
            <section className="success-banner" role="status" aria-label="تأكيد تسجيل الحجز">
              <p>
                <strong>تم تسجيل الحجز بنجاح</strong> — رقم الحجز{' '}
                <span className="code">{location.state.createdAppointment.bookingNumber}</span>
              </p>
              <p>
                {location.state.createdAppointment.patientName} —{' '}
                {location.state.createdAppointment.doctorName} —{' '}
                {formatArabicDate(location.state.createdAppointment.date)}،{' '}
                {location.state.createdAppointment.time}
              </p>
            </section>
          )}

          <div className="stat-grid">
            <StatCard label="إجمالي مواعيد اليوم" value={todayStats.total} tone="primary" />
            <StatCard label="مواعيد مؤكدة" value={todayStats.confirmed} tone="info" />
            <StatCard label="تم تسجيل الوصول" value={todayStats.checkedIn} tone="primary" />
            <StatCard label="في الانتظار" value={todayStats.waiting} tone="warning" />
            <StatCard label="تم الكشف" value={todayStats.completed} tone="success" />
          </div>

          <section aria-labelledby="waiting-queue-heading" className="reception-queue-section">
            <SectionHeader
              id="waiting-queue-heading"
              title="قوائم انتظار الأطباء"
              description="يظهر كل موعد في قائمة الطبيب المسند إليه فقط."
            />
            <div className="reception-queue-grid">
              {doctors.map((doctor) => {
                const queue = queues[doctor.id] ?? [];
                return (
                  <section
                    className="card reception-queue"
                    key={doctor.id}
                    aria-labelledby={`queue-${doctor.id}`}
                  >
                    <div className="reception-queue__doctor">
                      <Avatar
                        name={doctor.name}
                        src={doctor.photoUrl}
                        doctorId={doctor.id}
                        fallbackSrc="/doctor-placeholder.svg"
                        size={40}
                        alt={`صورة الطبيب ${doctor.name}`}
                      />
                      <h3 id={`queue-${doctor.id}`}>{doctor.name}</h3>
                    </div>
                    {queue.length ? (
                      <ol>
                        {queue.map((item) => (
                          <li key={item.id}>
                            <span className="cell-strong">{item.patientName}</span>
                            <span>
                              {item.time} · <StatusBadge status={item.status} />
                            </span>
                            <span className="muted">
                              وقت الوصول:{' '}
                              {item.checkedInAt
                                ? new Date(item.checkedInAt).toLocaleTimeString('ar-EG-u-nu-latn', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : 'غير مسجل'}
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="muted">لا يوجد مرضى في الانتظار.</p>
                    )}
                  </section>
                );
              })}
            </div>
          </section>

          <section id="reception-appointments-panel" aria-labelledby="reception-schedule-heading">
            <SectionHeader
              id="reception-schedule-heading"
              title="حجوزات اليوم"
              description={`عرض ${rows.length} من أصل ${todayAppointments.length} موعد`}
            />

            <div className="card">
              <div className="filter-bar">
                <SearchInput
                  id="reception-search"
                  label="بحث بالاسم أو رقم الحجز أو الهاتف"
                  value={search}
                  onChange={setSearch}
                  placeholder="اسم المريض أو رقم الحجز…"
                />
                <Select
                  id="reception-status"
                  label="تصفية بالحالة"
                  value={status}
                  placeholder="كل الحالات"
                  options={STATUS_OPTIONS}
                  onChange={(event) => setStatus(event.target.value)}
                />
              </div>
            </div>

            <ReceptionAppointmentsPanel
              appointments={rows}
              doctors={doctors}
              emptyMessage={
                todayAppointments.length === 0
                  ? 'لا توجد حجوزات اليوم'
                  : 'لا توجد مواعيد مطابقة للبحث أو التصفية.'
              }
              onChanged={query.reload}
            />
          </section>
        </>
      )}
    </div>
  );
}
