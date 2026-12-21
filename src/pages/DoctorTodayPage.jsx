import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { APPOINTMENT_STATUS } from '../models/enums.js';
import { appointmentsApi, catalogApi } from '../services/mockApi.js';
import { clinicWorkflow } from '../services/clinicWorkflow.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatArabicDate, formatArabicDateShort, maskPhone, todayISO } from '../utils/format.js';
import { buildDoctorPatientSummaries } from '../utils/doctorPatients.js';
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

// eslint-disable-next-line react-refresh/only-export-components
export function getDoctorTodayAppointments(appointments, today = todayISO()) {
  return appointments
    .filter((item) => item.date === today && item.status !== APPOINTMENT_STATUS.CANCELLED)
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

/**
 * Doctor workspace: a personal overview of the doctor's own schedule — today's
 * patients, waiting / completed counters, upcoming appointments, the patient
 * list and consultation workflow. Queries are scoped to `user.id`.
 */
export default function DoctorTodayPage() {
  const { user } = useAuth();
  useDocumentTitle('لوحة الطبيب');
  const today = todayISO();

  const query = useAsync(() => appointmentsApi.list({ doctorId: user.id }), `doctor|${user.id}`);
  const visitsQuery = useAsync(
    () => clinicWorkflow.getVisitsByDoctorId(user.id, user.id),
    `doctor-visits|${user.id}`,
  );
  const doctorProfileQuery = useAsync(
    () => catalogApi.getDoctorById(user.id),
    `doctor-profile|${user.id}`,
  );
  const appointments = useMemo(() => query.data ?? [], [query.data]);

  const { todayList, patients, counts } = useMemo(() => {
    const todayItems = getDoctorTodayAppointments(appointments, today);

    return {
      todayList: todayItems,
      patients: buildDoctorPatientSummaries(appointments, visitsQuery.data ?? [], today, user.id),
      counts: {
        today: todayItems.length,
        waiting: todayItems.filter((item) => item.status === APPOINTMENT_STATUS.WAITING).length,
        completed: todayItems.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED).length,
      },
    };
  }, [appointments, today, user.id, visitsQuery.data]);

  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  const startConsultation = async (id) => {
    setBusyId(id);
    setActionError(null);
    try {
      await clinicWorkflow.transitionAppointmentStatus(id, APPOINTMENT_STATUS.IN_CONSULTATION);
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
          {row.patientPhone && (
            <span className="muted">
              <bdi dir="ltr">{maskPhone(row.patientPhone)}</bdi>
            </span>
          )}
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
          {row.status === APPOINTMENT_STATUS.WAITING && (
            <Button
              variant="primary"
              loading={busyId === row.id}
              onClick={() => startConsultation(row.id)}
            >
              {busyId === row.id ? 'جارٍ البدء…' : 'بدء الكشف'}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="page">
      <div className="doctor-dashboard-heading">
        <Avatar
          name={user.name}
          src={doctorProfileQuery.data?.photoUrl}
          doctorId={user.id}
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
                  emptyMessage="لا توجد كشوفات اليوم"
                />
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
                          to={`/doctor/visits/${patient.lastVisitId}`}
                        >
                          <span className="cell-strong">{patient.name}</span>
                          <span className="muted">
                            {patient.visits > 0
                              ? `${patient.visits} زيارة · آخر زيارة ${formatArabicDateShort(patient.lastVisitDate)}`
                              : 'لا توجد زيارات سابقة'}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="card">
                    <EmptyState message="لا يوجد مرضى اليوم" />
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
