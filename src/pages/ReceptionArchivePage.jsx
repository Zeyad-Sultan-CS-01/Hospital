import { useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { appointmentsApi, catalogApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { todayISO } from '../utils/format.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Input from '../components/ui/Input.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import DashboardSkeleton from '../components/ui/DashboardSkeleton.jsx';
import ReceptionAppointmentsPanel from '../components/reception/ReceptionAppointmentsPanel.jsx';

const ARCHIVE_TABS = [
  { id: 'past', label: 'السابقة' },
  { id: 'upcoming', label: 'القادمة' },
];
const EMPTY_APPOINTMENTS = [];

async function loadArchiveData() {
  const [appointments, doctors] = await Promise.all([
    appointmentsApi.list(),
    catalogApi.listDoctors(),
  ]);
  return { appointments, doctors };
}

/**
 * Reception archive: a read-only view of past bookings and an upcoming view
 * that keeps the dashboard's actions. It is purely a date-scoped filter over
 * the same appointment data — nothing is copied, moved or mutated on load.
 */
export default function ReceptionArchivePage() {
  useDocumentTitle('الأرشيف');
  const today = todayISO();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab = requested === 'upcoming' ? 'upcoming' : 'past';
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const debounced = useDebouncedValue(search);

  const query = useAsync(() => loadArchiveData(), 'reception-archive');
  const allAppointments = query.data?.appointments ?? EMPTY_APPOINTMENTS;
  const doctors = query.data?.doctors ?? [];

  const tabCounts = useMemo(
    () => ({
      past: allAppointments.filter((item) => item.date < today).length,
      upcoming: allAppointments.filter((item) => item.date > today).length,
    }),
    [allAppointments, today],
  );

  const scopedAppointments = useMemo(() => {
    const scoped = allAppointments.filter((item) =>
      tab === 'past' ? item.date < today : item.date > today,
    );
    const direction = tab === 'past' ? -1 : 1;
    return scoped.sort(
      (a, b) => direction * `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`),
    );
  }, [allAppointments, tab, today]);

  const rows = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    return scopedAppointments.filter((item) => {
      const dateOk = !dateFilter || item.date === dateFilter;
      const searchOk =
        !q ||
        [item.patientName, item.bookingNumber, item.patientPhone].some((value) =>
          String(value ?? '')
            .toLowerCase()
            .includes(q),
        );
      return dateOk && searchOk;
    });
  }, [scopedAppointments, debounced, dateFilter]);

  return (
    <div className="page reception-page">
      <PageHeader title="الأرشيف" description="المواعيد السابقة والقادمة مجمعة حسب اليوم." />

      {query.status === 'loading' && <DashboardSkeleton variant="table" />}

      {query.status === 'error' && (
        <ErrorState
          message={query.error?.message ?? 'تعذّر تحميل الأرشيف.'}
          onRetry={query.reload}
        />
      )}

      {query.status === 'success' && (
        <>
          {location.state?.createdAppointment && (
            <div className="card notice notice--success" role="status">
              <strong>تم تسجيل الحجز بنجاح</strong> — رقم الحجز{' '}
              <span className="code">{location.state.createdAppointment.bookingNumber}</span>
            </div>
          )}
          <div className="schedule-tabs" role="group" aria-label="نطاق الأرشيف">
            {ARCHIVE_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                className={`schedule-tabs__tab ${tab === item.id ? 'is-active' : ''}`}
                onClick={() => setSearchParams({ tab: item.id })}
              >
                {item.label}
                <span className="schedule-tabs__count">{tabCounts[item.id]}</span>
              </button>
            ))}
          </div>

          <div className="card">
            <div className="filter-bar">
              <SearchInput
                id="archive-search"
                label="بحث بالاسم أو رقم الحجز أو الهاتف"
                value={search}
                onChange={setSearch}
                placeholder="اسم المريض أو رقم الحجز…"
              />
              <Input
                id="archive-date"
                type="date"
                label="تصفية بالتاريخ"
                value={dateFilter}
                onChange={(event) => setDateFilter(event.target.value)}
              />
            </div>
          </div>

          <section aria-labelledby="archive-list-heading">
            <SectionHeader
              id="archive-list-heading"
              title={tab === 'past' ? 'المواعيد السابقة' : 'المواعيد القادمة'}
              description={`عرض ${rows.length} موعد`}
            />
            <ReceptionAppointmentsPanel
              appointments={rows}
              doctors={doctors}
              readOnly={tab === 'past'}
              emptyMessage={tab === 'past' ? 'لا توجد مواعيد سابقة.' : 'لا توجد مواعيد قادمة.'}
              onChanged={query.reload}
            />
          </section>
        </>
      )}
    </div>
  );
}
