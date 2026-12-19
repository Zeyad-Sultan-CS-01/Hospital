import { Link } from 'react-router-dom';
import Icon from '../ui/Icon.jsx';
import { specialtyIconName } from '../../utils/labels.js';

/** Section card for a medical specialty; links to its doctors. */
export default function SpecialtyCard({ specialty }) {
  return (
    <Link className="card card--link specialty-card" to={`/specialties/${specialty.id}`}>
      <div className="specialty-card__head">
        <span className="specialty-card__icon" aria-hidden="true">
          <Icon name={specialtyIconName(specialty.id)} size={22} />
        </span>
        <h3>{specialty.name}</h3>
      </div>

      {specialty.description && <p className="muted">{specialty.description}</p>}

      {typeof specialty.doctorCount === 'number' && (
        <span className="specialty-card__count">
          <Icon name="users" size={16} />
          {specialty.doctorCount} أطباء
        </span>
      )}
    </Link>
  );
}
