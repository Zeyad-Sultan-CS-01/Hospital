import { formatArabicDate, maskPhone } from '../../utils/format.js';
import StatusBadge from '../ui/StatusBadge.jsx';

/**
 * Appointment summary card.
 * @param {{ appointment: import('../../models/index.js').Appointment, showPatient?: boolean, actions?: import('react').ReactNode }} props
 */
export default function AppointmentCard({ appointment, showPatient = false, actions }) {
  const title = showPatient ? appointment.patientName : appointment.doctorName;

  return (
    <article className="card appointment-card">
      <div className="appointment-card__head">
        <h3>{title}</h3>
        <StatusBadge status={appointment.status} />
      </div>

      {showPatient && <p className="muted">{appointment.doctorName}</p>}
      {showPatient && appointment.patientPhone && (
        <p className="muted">
          الهاتف: <bdi dir="ltr">{maskPhone(appointment.patientPhone)}</bdi>
        </p>
      )}

      <p>
        {formatArabicDate(appointment.date)} — <span className="num">{appointment.time}</span>
      </p>
      <p className="muted">
        رقم الحجز: <span className="code">{appointment.bookingNumber}</span>
      </p>

      {actions && <div className="row appointment-card__actions">{actions}</div>}
    </article>
  );
}
