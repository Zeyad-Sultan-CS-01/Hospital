import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { APPOINTMENT_STATUS } from '../models/enums.js';
import { appointmentsApi, catalogApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatArabicDate, formatArabicDateShort, maskPhone, todayISO } from '../utils/format.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import Table from '../components/ui/Table.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import DashboardSkeleton from '../components/ui/DashboardSkeleton.jsx';
import Button from '../components/ui/Button.jsx';
import Avatar from '../components/ui/Avatar.jsx';

/** Chronological sort key ("date time") for stable ordering. */
const sortKey = (appointment) => `${appointment.date} ${appointment.time}`;

/**
 * Doctor workspace: a personal overview of the doctor's own schedule — today's
 * patients, waiting / completed counters, upcoming appointments, the patient
 * list and one-tap visit completion. Queries are scoped to `user.id`.
 */
export default function DoctorTodayPage() {
  const { user } = useAuth();
  useDocumentTitle('لوحة الطبيب');
  const today = todayISO();

  const query = useAsync(() => appointmentsApi.list({ doctorId: user.id }), `doctor|${user.id}`);
  const doctorProfileQuery = useAsync(
    () => catalogApi.getDoctorById(user.id),
    `doctor-profile|${user.id}`,
  );
  const appointments = useMemo(() => query.data ?? [], [query.data]);

  const { todayList, upcoming, patients, counts } = useMemo(() => {
    const sorted = [...appointments].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    const todayItems = sorted.filter((item) => item.date === today);
    const upcomingItems = sorted.filter(
      (item) => item.status === APPOINTMENT_STATUS.PENDING && item.date > today,
    );

    const patientMap = new Map();
    [...appointments]
      .sort((a, b) => sortKey(b).localeCompare(sortKey(a)))
      .forEach((item) => {
        const existing = patientMap.get(item.patientId);
        if (existing) {
          existing.visits += 1;
        } else {
          patientMap.set(item.patientId, {
            id: item.patientId,
            name: item.patientName,
            phone: item.patientPhone,
            lastVisit: item,
            visits: 1,
          });
        }
      });

    return {
      todayList: todayItems,
      upcoming: upcomingItems,
      patients: Array.from(patientMap.values()),
      counts: {
        today: todayItems.length,
        waiting: todayItems.filter((item) => item.status === APPOINTMENT_STATUS.PENDING).length,
        completed: todayItems.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED).length,
        upcoming: upcomingItems.length,
      },
    };
  }, [appointments, today]);

  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  const completeVisit = async (id) => {
    setBusyId(id);
    setActionError(null);
    try {
      await appointmentsApi.update(id, { status: APPOINTMENT_STATUS.COMPLETED });
      query.reload();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const todayColumns = [
    {
      key: 'patient',
      header: 'المريض',
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-strong">{row.patientName}</span>
          {row.patientPhone && <span className="muted">{maskPhone(row.patientPhone)}</span>}
        </div>
      ),
    },
    {
      key: 'time',
      header: 'الوقت',
      render: (row) => <span className="num">{row.time}</span>,
    },
    {
      key: 'booking',
      header: 'رقم الحجز',
      render: (row) => <span className="code">{row.bookingNumber}</span>,
    },
    { key: 'status', header: 'الحالة', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      header: 'إجراء',
      align: 'end',
      render: (row) => (
        <div className="cell-actions">
          <Link className="btn btn--secondary" to={`/doctor/visits/${row.id}`}>
            التفاصيل
          </Link>
          {row.status === APPOINTMENT_STATUS.PENDING && (
            <Button
              variant="primary"
              loading={busyId === row.id}
              onClick={() => completeVisit(row.id)}
            >
              {busyId === row.id ? 'جارٍ الحفظ…' : 'إتمام الكشف'}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const upcomingColumns = [
    { key: 'patient', header: 'المريض', render: (row) => row.patientName },
    { key: 'date', header: 'التاريخ', render: (row) => formatArabicDateShort(row.date) },
    { key: 'time', header: 'الوقت', render: (row) => row.time },
    { key: 'status', header: 'الحالة', render: (row) => <StatusBadge status={row.status} /> },
  ];

  return (
    <div className="page">
      <div className="doctor-dashboard-heading">
        <Avatar
          name={user.name}
          src={doctorProfileQuery.data?.photoUrl}
          fallbackSrc="/doctor-placeholder.svg"
          size={72}
          className="doctor-dashboard-heading__avatar"
          alt={`صورة توضيحية للطبيب ${doctorProfileQuery.data?.name ?? user.name}`}
        />
        <PageHeader
          title={`مرحباً، ${user.name}`}
          description={`${formatArabicDate(today)} — جدولك ومرضاك لهذا اليوم.`}
        />
      </div>

      {query.status === 'loading' && (
        <>
          <DashboardSkeleton variant="stats" />
          <DashboardSkeleton variant="table" />
        </>
      )}

      {query.status === 'error' && (
        <ErrorState
          message={query.error?.message ?? 'تعذّر تحميل جدول المواعيد.'}
          onRetry={query.reload}
        />
      )}

      {query.status === 'success' && (
        <>
          <div className="stat-grid">
            <StatCard label="مرضى اليوم" value={counts.today} tone="primary" />
            <StatCard label="في الانتظار" value={counts.waiting} tone="warning" />
            <StatCard label="تم الكشف" value={counts.completed} tone="success" />
            <StatCard label="مواعيد قادمة" value={counts.upcoming} tone="info" />
          </div>

          {actionError && (
            <p className="error" role="alert">
              {actionError}
            </p>
          )}

          <div className="dash-columns">
            <div className="dash-stack">
              <section aria-labelledby="doctor-today-heading">
                <SectionHeader
                  id="doctor-today-heading"
                  title="جدول اليوم"
                  description={`${counts.today} موعد — ${counts.waiting} في الانتظار`}
                />
                <Table
                  columns={todayColumns}
                  rows={todayList}
                  getRowKey={(row) => row.id}
                  caption="مرضى اليوم"
                  emptyMessage="لا يوجد مرضى في جدول اليوم."
                />
              </section>

              <section aria-labelledby="doctor-upcoming-heading">
                <SectionHeader id="doctor-upcoming-heading" title="المواعيد القادمة" />
                {upcoming.length > 0 ? (
                  <Table
                    columns={upcomingColumns}
                    rows={upcoming}
                    getRowKey={(row) => row.id}
                    caption="المواعيد القادمة"
                  />
                ) : (
                  <div className="card">
                    <EmptyState message="لا توجد مواعيد قادمة بعد اليوم." />
                  </div>
                )}
              </section>
            </div>

            <div className="dash-stack">
              <section aria-labelledby="doctor-patients-heading">
                <SectionHeader id="doctor-patients-heading" title="قائمة المرضى" />
                {patients.length > 0 ? (
                  <ul className="mini-list">
                    {patients.map((patient) => (
                      <li key={patient.id}>
                        <Link
                          className="mini-list__item"
                          to={`/doctor/visits/${patient.lastVisit.id}`}
                        >
                          <span className="cell-strong">{patient.name}</span>
                          <span className="muted">
                            {patient.visits} زيارة · آخر زيارة{' '}
                            {formatArabicDateShort(patient.lastVisit.date)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="card">
                    <EmptyState message="لا يوجد مرضى مسجّلون بعد." />
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
