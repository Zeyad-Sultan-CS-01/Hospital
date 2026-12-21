import { Link } from 'react-router-dom';
import Avatar from '../ui/Avatar.jsx';
import Rating from '../ui/Rating.jsx';
import Icon from '../ui/Icon.jsx';

/**
 * Doctor summary card for the catalog / specialty screens.
 * Shows a photo (or initials fallback), name, specialty, experience, the
 * consultation fee, and a rating only when one is available.
 *
 * @param {{
 *   doctor: import('../../models/index.js').Doctor,
 *   specialtyName?: string,
 * }} props
 */
export default function DoctorCard({ doctor, specialtyName }) {
  return (
    <article className="card doctor-card">
      <div className="doctor-card__portrait">
        <Avatar
          name={doctor.name}
          src={doctor.photoUrl}
          doctorId={doctor.id}
          fallbackSrc="/doctor-placeholder.svg"
          size={640}
          className="doctor-card__image"
          alt={`صورة توضيحية تجريبية لـ${doctor.gender === 'female' ? 'الطبيبة' : 'الطبيب'} ${doctor.name}`}
        />
        <span className="doctor-card__portrait-badge">
          <Icon name="checkCircle" size={15} /> طبيب تجريبي
        </span>
      </div>
      <div className="doctor-card__head">
        <div className="doctor-card__body">
          <h3>{doctor.name}</h3>
          {doctor.title && <p className="muted">{doctor.title}</p>}
        </div>
      </div>

      <p className="doctor-card__meta">
        {specialtyName && (
          <span>
            <Icon name="stethoscope" size={15} />
            {specialtyName}
          </span>
        )}
        {doctor.experienceYears != null && <span>خبرة {doctor.experienceYears} سنة</span>}
        <Rating value={doctor.rating} />
      </p>

      {doctor.consultationFee != null && (
        <p className="doctor-card__fee">رسوم الكشف: {doctor.consultationFee} ج.م</p>
      )}

      <div className="doctor-card__actions">
        <Link className="btn btn--secondary" to={`/doctors/${doctor.id}`}>
          الملف الشخصي
        </Link>
        <Link className="btn btn--primary" to={`/doctors/${doctor.id}/book`}>
          احجز موعد
        </Link>
      </div>
    </article>
  );
}
