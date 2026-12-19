import { appointmentsApi, patientsApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import AsyncState from '../components/ui/AsyncState.jsx';
import AppointmentCard from '../components/appointments/AppointmentCard.jsx';

/** Patient: simplified, read-only medical file. */
export default function MedicalRecordPage() {
  const { user } = useAuth();
  useDocumentTitle('ملفي الطبي');
  const patientQuery = useAsync(() => patientsApi.getById(user.id), `patient|${user.id}`);
  const historyQuery = useAsync(
    () => appointmentsApi.list({ patientId: user.id }),
    `history|${user.id}`,
  );

  return (
    <div className="page">
      <header className="page-header">
        <h1>ملفي الطبي</h1>
        <p className="muted">عرض فقط — لا يمكن التعديل من هنا.</p>
      </header>

      <AsyncState
        status={patientQuery.status}
        error={patientQuery.error}
        onRetry={patientQuery.reload}
      >
        {patientQuery.data && (
          <div className="card record">
            <h2>{patientQuery.data.name}</h2>
            <dl className="record__list">
              <div>
                <dt>الهاتف</dt>
                <dd>{patientQuery.data.phone}</dd>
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

      <section aria-labelledby="history-heading">
        <h2 id="history-heading">سجل الزيارات</h2>
        <AsyncState
          status={historyQuery.status}
          error={historyQuery.error}
          isEmpty={historyQuery.data?.length === 0}
          emptyMessage="لا يوجد سجل زيارات."
          onRetry={historyQuery.reload}
        >
          <div className="grid grid--cards">
            {(historyQuery.data ?? []).map((appointment) => (
              <AppointmentCard key={appointment.id} appointment={appointment} />
            ))}
          </div>
        </AsyncState>
      </section>
    </div>
  );
}
