import { useMemo, useState } from 'react';
import { APPOINTMENT_STATUS, APPOINTMENT_STATUS_VALUES } from '../../models/enums.js';
import { clinicWorkflow } from '../../services/clinicWorkflow.js';
import { formatArabicDate, maskPhone, todayISO } from '../../utils/format.js';
import { APPOINTMENT_STATUS_LABELS } from '../../utils/labels.js';
import SectionHeader from '../ui/SectionHeader.jsx';
import Table from '../ui/Table.jsx';
import StatusBadge from '../ui/StatusBadge.jsx';
import Avatar from '../ui/Avatar.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';

const STATUS_OPTIONS = APPOINTMENT_STATUS_VALUES.map((value) => ({
  value,
  label: APPOINTMENT_STATUS_LABELS[value],
}));

/**
 * Reception appointments board shared by the dashboard and the archive: it
 * groups the given appointments by day and renders the existing table with the
 * current arrival / reassignment / status-change actions.
 *
 * `readOnly` hides every mutating control (used by the archive's past tab) so
 * the same table can be reused without offering edits.
 *
 * @param {{
 *   appointments: Array<any>,
 *   doctors: Array<any>,
 *   readOnly?: boolean,
 *   emptyMessage?: string,
 *   onChanged?: () => void,
 * }} props
 */
export default function ReceptionAppointmentsPanel({
  appointments,
  doctors,
  readOnly = false,
  emptyMessage = 'لا توجد مواعيد لعرضها.',
  onChanged,
}) {
  const date = todayISO();
  const [pendingCancel, setPendingCancel] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState('');

  const groupedRows = useMemo(() => {
    const groups = new Map();
    appointments.forEach((item) => {
      if (!groups.has(item.date)) groups.set(item.date, []);
      groups.get(item.date).push(item);
    });
    return [...groups.entries()];
  }, [appointments]);

  const runStatusChange = async (id, nextStatus) => {
    setBusyId(id);
    setActionError(null);
    try {
      await clinicWorkflow.transitionAppointmentStatus(id, nextStatus);
      setActionSuccess('تم تحديث حالة الموعد.');
      onChanged?.();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const checkIn = async (appointment) => {
    setBusyId(appointment.id);
    setActionError(null);
    setActionSuccess('');
    try {
      if (appointment.status === APPOINTMENT_STATUS.CHECKED_IN) {
        await clinicWorkflow.enterWaitingQueue(appointment.id);
      } else {
        await clinicWorkflow.checkInAndQueue(appointment.id, appointment.patientId);
      }
      setActionSuccess(
        `تم تسجيل وصول ${appointment.patientName} وإضافته إلى قائمة ${appointment.doctorName}.`,
      );
      onChanged?.();
    } catch (error) {
      setActionError(error.message || 'تعذّر تسجيل وصول المريض.');
    } finally {
      setBusyId(null);
    }
  };

  const reassign = async (appointment, doctorId) => {
    if (!doctorId || doctorId === appointment.doctorId) return;
    setBusyId(appointment.id);
    setActionError(null);
    setActionSuccess('');
    try {
      const updated = await clinicWorkflow.reassignDoctor(appointment.id, doctorId);
      setActionSuccess(`تم إسناد الموعد إلى ${updated.doctorName}.`);
      onChanged?.();
    } catch (error) {
      setActionError(error.message || 'تعذّر تغيير الطبيب.');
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
      render: (row) =>
        row.patientPhone ? <bdi dir="ltr">{maskPhone(row.patientPhone)}</bdi> : '—',
    },
    {
      key: 'doctor',
      header: 'الطبيب',
      render: (row) => {
        const doctor = doctors.find((item) => item.id === row.doctorId);
        return (
          <div className="reception-doctor-cell">
            <Avatar
              name={row.doctorName}
              src={doctor?.photoUrl}
              doctorId={row.doctorId}
              fallbackSrc="/doctor-placeholder.svg"
              size={36}
              alt={`صورة الطبيب ${row.doctorName}`}
            />
            <span>{row.doctorName}</span>
          </div>
        );
      },
    },
    { key: 'time', header: 'الوقت', render: (row) => row.time },
    { key: 'status', header: 'الحالة', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'arrival',
      header: 'الوصول',
      render: (row) =>
        row.checkedInAt ? (
          <span>
            {new Date(row.checkedInAt).toLocaleTimeString('ar-EG-u-nu-latn', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        ) : (
          <span className="muted">لم يصل بعد</span>
        ),
    },
    ...(readOnly
      ? []
      : [
          {
            key: 'checkin',
            header: 'استقبال المريض',
            render: (row) => {
              const canCheckIn =
                row.date === date &&
                [
                  APPOINTMENT_STATUS.PENDING,
                  APPOINTMENT_STATUS.CONFIRMED,
                  APPOINTMENT_STATUS.CHECKED_IN,
                ].includes(row.status);
              return canCheckIn ? (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  disabled={busyId === row.id}
                  onClick={() => checkIn(row)}
                >
                  {row.status === APPOINTMENT_STATUS.CHECKED_IN
                    ? 'إضافة إلى الانتظار'
                    : 'تسجيل الوصول'}
                </button>
              ) : (
                <span className="muted">—</span>
              );
            },
          },
          {
            key: 'reassign',
            header: 'الطبيب المسؤول',
            render: (row) => {
              const canReassign = [
                APPOINTMENT_STATUS.PENDING,
                APPOINTMENT_STATUS.CONFIRMED,
                APPOINTMENT_STATUS.CHECKED_IN,
                APPOINTMENT_STATUS.WAITING,
              ].includes(row.status);
              return canReassign ? (
                <label className="inline-field">
                  <span className="sr-only">تغيير طبيب موعد {row.patientName}</span>
                  <select
                    value={row.doctorId}
                    disabled={busyId === row.id}
                    onChange={(event) => reassign(row, event.target.value)}
                  >
                    {doctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        {doctor.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <span>{row.doctorName}</span>
              );
            },
          },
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
        ]),
  ];

  return (
    <>
      {!readOnly && actionSuccess && (
        <p className="success-banner" role="status">
          {actionSuccess}
        </p>
      )}
      {!readOnly && actionError && (
        <p className="error" role="alert">
          {actionError}
        </p>
      )}

      {groupedRows.length > 0 ? (
        groupedRows.map(([groupDate, groupAppointments]) => (
          <section className="card" key={groupDate} aria-labelledby={`reception-day-${groupDate}`}>
            <SectionHeader
              id={`reception-day-${groupDate}`}
              title={formatArabicDate(groupDate)}
              description={`${groupAppointments.length} موعد`}
            />
            <Table
              columns={columns}
              rows={groupAppointments}
              getRowKey={(row) => row.id}
              caption={formatArabicDate(groupDate)}
              emptyMessage={emptyMessage}
            />
          </section>
        ))
      ) : (
        <Table
          columns={columns}
          rows={[]}
          getRowKey={(row) => row.id}
          emptyMessage={emptyMessage}
        />
      )}

      {!readOnly && (
        <ConfirmDialog
          open={Boolean(pendingCancel)}
          title="إلغاء الموعد"
          message={`تأكيد إلغاء موعد ${pendingCancel?.appointment.patientName ?? ''}؟`}
          confirmLabel="نعم، إلغاء"
          busy={busyId !== null}
          onConfirm={confirmCancel}
          onCancel={() => setPendingCancel(null)}
        />
      )}
    </>
  );
}
