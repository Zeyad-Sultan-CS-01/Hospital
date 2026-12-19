import { useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { APPOINTMENT_STATUS, APPOINTMENT_STATUS_VALUES } from '../models/enums.js';
import { appointmentsApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { formatArabicDate, maskPhone, todayISO } from '../utils/format.js';
import { APPOINTMENT_STATUS_LABELS } from '../utils/labels.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Select from '../components/ui/Select.jsx';
import Table from '../components/ui/Table.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import DashboardSkeleton from '../components/ui/DashboardSkeleton.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import Icon from '../components/ui/Icon.jsx';
import { filterAppointmentsByRange } from '../utils/appointments.js';

const APPOINTMENT_RANGES = [
  { id: 'today', label: 'مواعيد اليوم' },
  { id: 'upcoming', label: 'المواعيد القادمة' },
  { id: 'all', label: 'كل المواعيد' },
];

const STATUS_OPTIONS = APPOINTMENT_STATUS_VALUES.map((value) => ({
  value,
  label: APPOINTMENT_STATUS_LABELS[value],
}));

/**
 * Reception workspace: today's counters, the day's appointment table, instant
 * search / status filters and a manual-booking shortcut. Counters double as
 * filters, so every visible control changes what the operator sees.
 */
export default function ReceptionSchedulePage() {
  useDocumentTitle('لوحة الاستقبال');
  const date = todayISO();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const requestedRange = searchParams.get('view');
  const range = APPOINTMENT_RANGES.some((item) => item.id === requestedRange)
    ? requestedRange
    : 'today';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const debounced = useDebouncedValue(search);

  // Load the shared mock store once so every date range is available in this view.
  const query = useAsync(() => appointmentsApi.list(), `reception-appointments|${date}`);
  const allAppointments = useMemo(() => query.data ?? [], [query.data]);
  const appointments = useMemo(() => {
    const filtered = filterAppointmentsByRange(allAppointments, range, date);
    if (range === 'today') return filtered;
    return [...filtered].sort((a, b) => {
      const dateOrder = a.date.localeCompare(b.date);
      const timeOrder = a.time.localeCompare(b.time);
      return range === 'upcoming' ? dateOrder || timeOrder : -(dateOrder || timeOrder);
    });
  }, [allAppointments, range, date]);

  const counts = useMemo(
    () => ({
      total: appointments.length,
      pending: appointments.filter((item) => item.status === APPOINTMENT_STATUS.PENDING).length,
      completed: appointments.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED).length,
      cancelled: appointments.filter((item) => item.status === APPOINTMENT_STATUS.CANCELLED).length,
    }),
    [appointments],
  );

  const rows = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    return appointments.filter((item) => {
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
  }, [appointments, debounced, status]);

  const [pendingCancel, setPendingCancel] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  const runStatusChange = async (id, nextStatus) => {
    setBusyId(id);
    setActionError(null);
    try {
      if (nextStatus === APPOINTMENT_STATUS.CANCELLED) {
        await appointmentsApi.cancel(id);
      } else {
        await appointmentsApi.update(id, { status: nextStatus });
      }
      query.reload();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusSelect = (appointment, nextStatus) => {
    if (nextStatus === appointment.status) return;
    // Confirm before cancelling; every other transition applies immediately.
    if (nextStatus === APPOINTMENT_STATUS.CANCELLED) {
      setPendingCancel({ appointment, nextStatus });
    } else {
      runStatusChange(appointment.id, nextStatus);
    }
  };

  const confirmCancel = async () => {
    if (!pendingCancel) return;
    await runStatusChange(pendingCancel.appointment.id, pendingCancel.nextStatus);
    setPendingCancel(null);
  };

  const toggleFilter = (value) => setStatus((current) => (current === value ? '' : value));

  const columns = [
    {
      key: 'patient',
      header: 'المريض',
      render: (row) => (
        <div className="cell-stack">
          <span className="cell-strong">{row.patientName}</span>
          <span className="muted">
            حجز <span className="code">{row.bookingNumber}</span>
          </span>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'الهاتف',
      render: (row) => (row.patientPhone ? maskPhone(row.patientPhone) : '—'),
    },
    { key: 'doctor', header: 'الطبيب', render: (row) => row.doctorName },
    ...(range === 'today'
      ? []
      : [{ key: 'date', header: 'التاريخ', render: (row) => formatArabicDate(row.date) }]),
    { key: 'time', header: 'الوقت', render: (row) => row.time },
    { key: 'status', header: 'الحالة', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      header: 'تغيير الحالة',
      align: 'end',
      render: (row) => (
        <label className="inline-field">
          <span className="sr-only">تغيير حالة موعد {row.patientName}</span>
          <select
            value={row.status}
            disabled={busyId === row.id}
            onChange={(event) => handleStatusSelect(row, event.target.value)}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      ),
    },
  ];

  return (
    <div className="page">
      <PageHeader
        title="لوحة الاستقبال"
        description={`${formatArabicDate(date)} — إدارة مواعيد اليوم والقادمة ومتابعة الحالات.`}
        actions={
          <Link className="btn btn--primary" to="/reception/book">
            <Icon name="plus" />
            حجز يدوي
          </Link>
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

          <div className="schedule-tabs" role="group" aria-label="نطاق المواعيد">
            {APPOINTMENT_RANGES.map((item) => (
              <button
                key={item.id}
                id={`appointment-range-${item.id}`}
                type="button"
                aria-pressed={range === item.id}
                className={`schedule-tabs__tab ${range === item.id ? 'is-active' : ''}`}
                onClick={() => setSearchParams({ view: item.id })}
              >
                {item.label}
                <span className="schedule-tabs__count">
                  {filterAppointmentsByRange(allAppointments, item.id, date).length}
                </span>
              </button>
            ))}
          </div>

          <div className="stat-grid">
            <StatCard
              label={
                range === 'today'
                  ? 'إجمالي اليوم'
                  : range === 'upcoming'
                    ? 'إجمالي القادمة'
                    : 'إجمالي المواعيد'
              }
              value={counts.total}
              tone="primary"
              active={status === ''}
              onClick={() => setStatus('')}
            />
            <StatCard
              label="في الانتظار"
              value={counts.pending}
              tone="warning"
              active={status === APPOINTMENT_STATUS.PENDING}
              onClick={() => toggleFilter(APPOINTMENT_STATUS.PENDING)}
            />
            <StatCard
              label="تم الكشف"
              value={counts.completed}
              tone="success"
              active={status === APPOINTMENT_STATUS.COMPLETED}
              onClick={() => toggleFilter(APPOINTMENT_STATUS.COMPLETED)}
            />
            <StatCard
              label="ملغاة"
              value={counts.cancelled}
              tone="danger"
              active={status === APPOINTMENT_STATUS.CANCELLED}
              onClick={() => toggleFilter(APPOINTMENT_STATUS.CANCELLED)}
            />
          </div>

          <section id="reception-appointments-panel" aria-labelledby="reception-schedule-heading">
            <SectionHeader
              id="reception-schedule-heading"
              title={APPOINTMENT_RANGES.find((item) => item.id === range)?.label}
              description={`عرض ${rows.length} من أصل ${counts.total} موعد`}
              actions={
                <Link className="btn btn--ghost" to="/reception/book">
                  حجز موعد جديد
                </Link>
              }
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

            {actionError && (
              <p className="error" role="alert">
                {actionError}
              </p>
            )}

            <Table
              columns={columns}
              rows={rows}
              getRowKey={(row) => row.id}
              caption={APPOINTMENT_RANGES.find((item) => item.id === range)?.label}
              emptyMessage={
                counts.total === 0
                  ? range === 'today'
                    ? 'لا توجد مواعيد مسجّلة اليوم بعد.'
                    : range === 'upcoming'
                      ? 'لا توجد مواعيد قادمة مسجّلة.'
                      : 'لا توجد مواعيد مسجّلة.'
                  : 'لا توجد مواعيد مطابقة للبحث أو التصفية.'
              }
            />
          </section>
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingCancel)}
        title="إلغاء الموعد"
        message={`تأكيد إلغاء موعد ${pendingCancel?.appointment.patientName ?? ''}؟`}
        confirmLabel="نعم، إلغاء"
        busy={busyId !== null}
        onConfirm={confirmCancel}
        onCancel={() => setPendingCancel(null)}
      />
    </div>
  );
}
