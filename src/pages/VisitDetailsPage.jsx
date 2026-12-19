import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { APPOINTMENT_STATUS } from '../models/enums.js';
import { appointmentsApi, patientsApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatArabicDate } from '../utils/format.js';
import AsyncState from '../components/ui/AsyncState.jsx';
import Button from '../components/ui/Button.jsx';
import Icon from '../components/ui/Icon.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';

/** Doctor: read-only visit details + a shortcut to mark the visit completed. */
export default function VisitDetailsPage() {
  const { appointmentId } = useParams();

  useDocumentTitle('تفاصيل الزيارة');

  const appointmentQuery = useAsync(
    () => appointmentsApi.getById(appointmentId),
    `visit|${appointmentId}`,
  );
  const patientId = appointmentQuery.data?.patientId;

  const patientQuery = useAsync(
    () => (patientId ? patientsApi.getById(patientId) : Promise.resolve(null)),
    `visit-patient|${patientId}`,
  );

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  const markCompleted = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await appointmentsApi.update(appointmentId, { status: APPOINTMENT_STATUS.COMPLETED });
      appointmentQuery.reload();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page page--narrow">
      <nav className="breadcrumb" aria-label="مسار التنقّل">
        <Link className="link-back" to="/doctor">
          <Icon name="arrowRight" />
          <span>مرضى اليوم</span>
        </Link>
      </nav>

      <AsyncState
        status={appointmentQuery.status}
        error={appointmentQuery.error}
        onRetry={appointmentQuery.reload}
      >
        {appointmentQuery.data && (
          <div className="card">
            <div className="appointment-card__head">
              <h1>تفاصيل الزيارة</h1>
              <StatusBadge status={appointmentQuery.data.status} />
            </div>
            <dl className="record__list">
              <div>
                <dt>المريض</dt>
                <dd>{appointmentQuery.data.patientName}</dd>
              </div>
              <div>
                <dt>التاريخ</dt>
                <dd>{formatArabicDate(appointmentQuery.data.date)}</dd>
              </div>
              <div>
                <dt>الوقت</dt>
                <dd>
                  <span className="num">{appointmentQuery.data.time}</span>
                </dd>
              </div>
              <div>
                <dt>رقم الحجز</dt>
                <dd>
                  <span className="code">{appointmentQuery.data.bookingNumber}</span>
                </dd>
              </div>
            </dl>

            {actionError && (
              <p className="error" role="alert">
                {actionError}
              </p>
            )}

            {appointmentQuery.data.status === APPOINTMENT_STATUS.PENDING && (
              <Button onClick={markCompleted} loading={busy}>
                {busy ? 'جارٍ الحفظ…' : 'تعليم كمكتمل'}
              </Button>
            )}
          </div>
        )}
      </AsyncState>

      <section aria-labelledby="patient-heading">
        <h2 id="patient-heading">بيانات المريض</h2>
        <AsyncState
          status={patientQuery.status}
          error={patientQuery.error}
          isEmpty={!patientQuery.data}
          emptyMessage="لا تتوفر بيانات إضافية للمريض."
          onRetry={patientQuery.reload}
        >
          {patientQuery.data && (
            <div className="card record">
              <dl className="record__list">
                <div>
                  <dt>الاسم</dt>
                  <dd>{patientQuery.data.name}</dd>
                </div>
                <div>
                  <dt>العمر</dt>
                  <dd>{patientQuery.data.age}</dd>
                </div>
                <div>
                  <dt>فصيلة الدم</dt>
                  <dd>{patientQuery.data.bloodType || 'غير محدد'}</dd>
                </div>
                <div>
                  <dt>ملاحظات</dt>
                  <dd>{patientQuery.data.notes || 'لا توجد'}</dd>
                </div>
              </dl>
            </div>
          )}
        </AsyncState>
      </section>
    </div>
  );
}
