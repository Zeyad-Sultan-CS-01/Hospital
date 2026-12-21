import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { APPOINTMENT_STATUS } from '../models/enums.js';
import { appointmentsApi, catalogApi } from '../services/mockApi.js';
import { clinicWorkflow } from '../services/clinicWorkflow.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { useToast } from '../hooks/useToast.js';
import { APPOINTMENT_STATUS_LABELS } from '../utils/labels.js';
import { formatArabicDate } from '../utils/format.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import AsyncState from '../components/ui/AsyncState.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Modal from '../components/ui/Modal.jsx';
import Button from '../components/ui/Button.jsx';
import Icon from '../components/ui/Icon.jsx';
import AppointmentCard from '../components/appointments/AppointmentCard.jsx';
import AppointmentQrCode from '../components/appointments/AppointmentQrCode.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';

const QR_ELIGIBLE_STATUSES = [
  APPOINTMENT_STATUS.PENDING,
  APPOINTMENT_STATUS.CONFIRMED,
  APPOINTMENT_STATUS.CHECKED_IN,
  APPOINTMENT_STATUS.WAITING,
  APPOINTMENT_STATUS.IN_CONSULTATION,
];

/**
 * Patient: view, search, inspect, reschedule and cancel own appointments.
 *
 * Ownership is enforced twice: the list is requested with `patientId: user.id`
 * (the service filters by it) and the cancel/update calls go through the mock
 * API, which owns the business rules.
 */
export default function MyAppointmentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  useDocumentTitle('مواعيدي');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [detailsId, setDetailsId] = useState(null);
  const [qrAppointmentId, setQrAppointmentId] = useState(null);
  const [pendingCancel, setPendingCancel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  const debounced = useDebouncedValue(search);

  const query = useAsync(
    () => appointmentsApi.list({ patientId: user.id }),
    `my-appointments|${user.id}`,
  );
  const appointments = useMemo(() => query.data ?? [], [query.data]);

  // Specialty names are only used to label the details view.
  const specialtiesQuery = useAsync(() => catalogApi.listSpecialties(), 'appointment-specialties');
  const specialtyNames = useMemo(
    () => new Map((specialtiesQuery.data ?? []).map((specialty) => [specialty.id, specialty.name])),
    [specialtiesQuery.data],
  );

  const counts = useMemo(
    () => ({
      total: appointments.length,
      [APPOINTMENT_STATUS.PENDING]: appointments.filter(
        (item) => item.status === APPOINTMENT_STATUS.PENDING,
      ).length,
      [APPOINTMENT_STATUS.COMPLETED]: appointments.filter(
        (item) => item.status === APPOINTMENT_STATUS.COMPLETED,
      ).length,
      [APPOINTMENT_STATUS.CANCELLED]: appointments.filter(
        (item) => item.status === APPOINTMENT_STATUS.CANCELLED,
      ).length,
    }),
    [appointments],
  );

  const rows = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    return appointments.filter((appointment) => {
      const statusOk = !status || appointment.status === status;
      const searchOk =
        !q ||
        [appointment.doctorName, appointment.bookingNumber, appointment.notes].some((value) =>
          String(value ?? '')
            .toLowerCase()
            .includes(q),
        );
      return statusOk && searchOk;
    });
  }, [appointments, debounced, status]);

  const details = useMemo(
    () => appointments.find((appointment) => appointment.id === detailsId) ?? null,
    [appointments, detailsId],
  );
  const qrAppointment = useMemo(
    () => appointments.find((appointment) => appointment.id === qrAppointmentId) ?? null,
    [appointments, qrAppointmentId],
  );

  const hasFilters = Boolean(debounced.trim() || status);
  const resetFilters = () => {
    setSearch('');
    setStatus('');
  };

  const toggleStatus = (value) => setStatus((current) => (current === value ? '' : value));

  const confirmCancel = async () => {
    if (!pendingCancel) return;
    setBusy(true);
    setActionError(null);
    try {
      await appointmentsApi.cancel(pendingCancel.id, { actorPatientId: user.id });
      toast('تم إلغاء الموعد وإتاحة الوقت للآخرين.', { tone: 'success' });
      setPendingCancel(null);
      setDetailsId(null);
      query.reload();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusy(false);
    }
  };

  const cardActions = (appointment) => (
    <>
      <Button variant="ghost" onClick={() => setDetailsId(appointment.id)}>
        التفاصيل
      </Button>
      {QR_ELIGIBLE_STATUSES.includes(appointment.status) && (
        <Button variant="secondary" onClick={() => setQrAppointmentId(appointment.id)}>
          عرض QR الحجز
        </Button>
      )}
      {appointment.status === APPOINTMENT_STATUS.PENDING && (
        <>
          <Link className="btn btn--secondary" to={`/appointments/${appointment.id}/edit`}>
            تعديل
          </Link>
          <Button variant="danger" onClick={() => setPendingCancel(appointment)}>
            إلغاء
          </Button>
        </>
      )}
    </>
  );

  const canManage = details?.status === APPOINTMENT_STATUS.PENDING;

  const completedVisitQuery = useAsync(
    () =>
      details?.status === APPOINTMENT_STATUS.COMPLETED
        ? clinicWorkflow
            .getVisitsByPatientId(user.id, user.id)
            .then((items) => items.find((visit) => visit.appointmentId === details.id) ?? null)
        : Promise.resolve(null),
    `appointment-visit|${user.id}|${details?.id ?? 'none'}|${details?.status ?? 'none'}`,
  );

  return (
    <div className="page">
      <PageHeader
        title="مواعيدي"
        description="تابع مواعيدك، عدّلها أو ألغِها، واعرض تفاصيل كل حجز."
        actions={
          <Link className="btn btn--primary" to="/">
            <Icon name="plus" size={18} />
            حجز موعد جديد
          </Link>
        }
      />

      {actionError && (
        <p className="error" role="alert">
          {actionError}
        </p>
      )}

      <AsyncState
        status={query.status}
        error={query.error}
        isEmpty={appointments.length === 0}
        emptyMessage="لا توجد مواعيد بعد. ابدأ بحجز موعد جديد من صفحة التخصصات."
        emptyAction={
          <Link className="btn btn--primary" to="/">
            تصفّح التخصصات
          </Link>
        }
        onRetry={query.reload}
      >
        <div className="stat-grid">
          <StatCard
            label="إجمالي المواعيد"
            value={counts.total}
            tone="primary"
            active={status === ''}
            onClick={() => setStatus('')}
          />
          <StatCard
            label={APPOINTMENT_STATUS_LABELS[APPOINTMENT_STATUS.PENDING]}
            value={counts[APPOINTMENT_STATUS.PENDING]}
            tone="warning"
            active={status === APPOINTMENT_STATUS.PENDING}
            onClick={() => toggleStatus(APPOINTMENT_STATUS.PENDING)}
          />
          <StatCard
            label={APPOINTMENT_STATUS_LABELS[APPOINTMENT_STATUS.COMPLETED]}
            value={counts[APPOINTMENT_STATUS.COMPLETED]}
            tone="success"
            active={status === APPOINTMENT_STATUS.COMPLETED}
            onClick={() => toggleStatus(APPOINTMENT_STATUS.COMPLETED)}
          />
          <StatCard
            label={APPOINTMENT_STATUS_LABELS[APPOINTMENT_STATUS.CANCELLED]}
            value={counts[APPOINTMENT_STATUS.CANCELLED]}
            tone="danger"
            active={status === APPOINTMENT_STATUS.CANCELLED}
            onClick={() => toggleStatus(APPOINTMENT_STATUS.CANCELLED)}
          />
        </div>

        <section aria-labelledby="my-appointments-heading">
          <SectionHeader
            id="my-appointments-heading"
            title="قائمة المواعيد"
            description={`عرض ${rows.length} من أصل ${counts.total} موعد`}
            actions={
              hasFilters && (
                <Button variant="ghost" onClick={resetFilters}>
                  إعادة الضبط
                </Button>
              )
            }
          />

          <div className="card">
            <div className="filter-bar">
              <SearchInput
                id="my-appointments-search"
                label="بحث باسم الطبيب أو رقم الحجز"
                value={search}
                onChange={setSearch}
                placeholder="اسم الطبيب أو رقم الحجز…"
              />
            </div>
          </div>

          {rows.length === 0 ? (
            <EmptyState
              message="لا توجد مواعيد مطابقة للبحث أو التصفية."
              action={
                <Button variant="secondary" onClick={resetFilters}>
                  مسح البحث
                </Button>
              }
            />
          ) : (
            <div className="grid grid--cards">
              {rows.map((appointment) => (
                <AppointmentCard
                  key={appointment.id}
                  appointment={appointment}
                  actions={cardActions(appointment)}
                />
              ))}
            </div>
          )}
        </section>
      </AsyncState>

      <Modal
        open={Boolean(details)}
        onClose={() => setDetailsId(null)}
        title="تفاصيل الموعد"
        footer={
          canManage && (
            <>
              <Link className="btn btn--secondary" to={`/appointments/${details.id}/edit`}>
                تعديل الموعد
              </Link>
              <Button variant="danger" onClick={() => setPendingCancel(details)}>
                إلغاء الموعد
              </Button>
            </>
          )
        }
      >
        {details && (
          <>
            <div className="row">
              <StatusBadge status={details.status} />
            </div>

            <dl className="summary-list">
              <div>
                <dt>رقم الحجز</dt>
                <dd>
                  <span className="code">{details.bookingNumber}</span>
                </dd>
              </div>
              <div>
                <dt>الطبيب</dt>
                <dd>{details.doctorName}</dd>
              </div>
              {specialtyNames.get(details.specialtyId) && (
                <div>
                  <dt>التخصص</dt>
                  <dd>{specialtyNames.get(details.specialtyId)}</dd>
                </div>
              )}
              <div>
                <dt>التاريخ</dt>
                <dd>{formatArabicDate(details.date)}</dd>
              </div>
              <div>
                <dt>الوقت</dt>
                <dd>{details.time}</dd>
              </div>
              <div>
                <dt>المريض</dt>
                <dd>{details.patientName}</dd>
              </div>
            </dl>

            {details.notes && <p className="muted">ملاحظات: {details.notes}</p>}

            {details.status === APPOINTMENT_STATUS.COMPLETED && completedVisitQuery.data && (
              <section className="record" aria-labelledby="appointment-visit-summary">
                <h3 id="appointment-visit-summary">ملخص الزيارة</h3>
                <dl className="record__list">
                  <div>
                    <dt>التشخيص</dt>
                    <dd>
                      {completedVisitQuery.data.diagnoses?.length
                        ? completedVisitQuery.data.diagnoses
                            .map((diagnosis) => diagnosis.name)
                            .join('، ')
                        : 'لا يوجد'}
                    </dd>
                  </div>
                  {completedVisitQuery.data.prescriptions?.length > 0 && (
                    <div>
                      <dt>الأدوية</dt>
                      <dd>
                        {completedVisitQuery.data.prescriptions
                          .map((prescription) =>
                            prescription.dose
                              ? `${prescription.medication} — ${prescription.dose}`
                              : prescription.medication,
                          )
                          .join('، ')}
                      </dd>
                    </div>
                  )}
                  {completedVisitQuery.data.clinicalNotes && (
                    <div>
                      <dt>ملاحظات سريرية</dt>
                      <dd>{completedVisitQuery.data.clinicalNotes}</dd>
                    </div>
                  )}
                </dl>
              </section>
            )}
          </>
        )}
      </Modal>

      <Modal
        open={Boolean(qrAppointment)}
        onClose={() => setQrAppointmentId(null)}
        title="رمز QR للحجز"
        size="sm"
        className="appointment-qr-modal"
      >
        {qrAppointment && <AppointmentQrCode appointment={qrAppointment} />}
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingCancel)}
        title="إلغاء الموعد"
        message={`هل أنت متأكد من إلغاء موعد ${pendingCancel?.doctorName ?? ''} بتاريخ ${
          pendingCancel ? formatArabicDate(pendingCancel.date) : ''
        } الساعة ${pendingCancel?.time ?? ''}؟`}
        confirmLabel="نعم، إلغاء"
        busy={busy}
        onConfirm={confirmCancel}
        onCancel={() => setPendingCancel(null)}
      />
    </div>
  );
}
