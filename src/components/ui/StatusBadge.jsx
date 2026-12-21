import { APPOINTMENT_STATUS } from '../../models/enums.js';
import { APPOINTMENT_STATUS_LABELS } from '../../utils/labels.js';
import Badge from './Badge.jsx';

/** Appointment status -> generic badge tone. */
const STATUS_TONES = {
  [APPOINTMENT_STATUS.PENDING]: 'warning',
  [APPOINTMENT_STATUS.CONFIRMED]: 'info',
  [APPOINTMENT_STATUS.CHECKED_IN]: 'primary',
  [APPOINTMENT_STATUS.WAITING]: 'warning',
  [APPOINTMENT_STATUS.IN_CONSULTATION]: 'info',
  [APPOINTMENT_STATUS.COMPLETED]: 'success',
  [APPOINTMENT_STATUS.CANCELLED]: 'danger',
};

/** Colour-coded appointment status pill. */
export default function StatusBadge({ status }) {
  return (
    <Badge tone={STATUS_TONES[status] ?? 'neutral'}>
      {APPOINTMENT_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}
