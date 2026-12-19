import { Link, useParams } from 'react-router-dom';
import { catalogApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import AsyncState from '../components/ui/AsyncState.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import DoctorCard from '../components/catalog/DoctorCard.jsx';
import Icon from '../components/ui/Icon.jsx';
import { specialtyIconName } from '../utils/labels.js';

/** Specialty detail: header with icon + the doctors that belong to it. */
export default function SpecialtyPage() {
  const { specialtyId } = useParams();

  const specialtyQuery = useAsync(
    () => catalogApi.getSpecialtyById(specialtyId),
    `specialty|${specialtyId}`,
  );
  const doctorsQuery = useAsync(
    () => catalogApi.listDoctors({ specialtyId }),
    `specialty-doctors|${specialtyId}`,
  );

  useDocumentTitle(specialtyQuery.data?.name ?? 'تخصص');

  const specialty = specialtyQuery.data;

  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="مسار التنقّل">
        <Link className="link-back" to="/">
          <Icon name="arrowRight" />
          <span>التخصصات</span>
        </Link>
      </nav>

      <AsyncState
        status={specialtyQuery.status}
        error={specialtyQuery.error}
        onRetry={specialtyQuery.reload}
      >
        {specialty && (
          <header className="card doctor-header">
            <span className="specialty-card__icon" aria-hidden="true">
              <Icon name={specialtyIconName(specialty.id)} size={26} />
            </span>
            <div className="doctor-header__body">
              <h1>{specialty.name}</h1>
              {specialty.description && <p className="muted">{specialty.description}</p>}
            </div>
            {typeof specialty.doctorCount === 'number' && (
              <span className="specialty-card__count">
                <Icon name="users" size={16} />
                {specialty.doctorCount} أطباء
              </span>
            )}
          </header>
        )}
      </AsyncState>

      <section aria-labelledby="specialty-doctors-heading">
        <SectionHeader
          id="specialty-doctors-heading"
          title="أطباء التخصص"
          description={`${doctorsQuery.data?.length ?? 0} طبيب`}
        />
        <AsyncState
          status={doctorsQuery.status}
          error={doctorsQuery.error}
          isEmpty={doctorsQuery.data?.length === 0}
          emptyMessage="لا يوجد أطباء في هذا التخصص حاليًا."
          onRetry={doctorsQuery.reload}
        >
          <div className="grid grid--cards">
            {(doctorsQuery.data ?? []).map((doctor) => (
              <DoctorCard key={doctor.id} doctor={doctor} specialtyName={specialty?.name} />
            ))}
          </div>
        </AsyncState>
      </section>
    </div>
  );
}
