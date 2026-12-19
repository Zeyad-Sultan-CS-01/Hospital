import { useMemo, useState } from 'react';
import { catalogApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Button from '../components/ui/Button.jsx';
import AsyncState from '../components/ui/AsyncState.jsx';
import SpecialtyCard from '../components/catalog/SpecialtyCard.jsx';
import DoctorCard from '../components/catalog/DoctorCard.jsx';

const DOCTOR_SORT_OPTIONS = [
  { value: 'default', label: 'الترتيب الافتراضي' },
  { value: 'rating', label: 'الأعلى تقييمًا' },
  { value: 'experience', label: 'الأكثر خبرة' },
  { value: 'fee', label: 'الأقل رسومًا' },
];

/** Presentation-only ordering; never fabricates values (missing ones sort last). */
function sortDoctors(doctors, sort) {
  const list = [...doctors];
  switch (sort) {
    case 'rating':
      return list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    case 'experience':
      return list.sort((a, b) => (b.experienceYears ?? 0) - (a.experienceYears ?? 0));
    case 'fee':
      return list.sort((a, b) => (a.consultationFee ?? 0) - (b.consultationFee ?? 0));
    default:
      return list;
  }
}

/** Specialties & doctors catalog: instant search, filters and section cards. */
export default function CatalogPage() {
  useDocumentTitle('التخصصات والأطباء');
  const [search, setSearch] = useState('');
  const [specialtyId, setSpecialtyId] = useState('');
  const [sort, setSort] = useState('default');
  const debounced = useDebouncedValue(search);

  // All specialties power the filter dropdown + name lookup; the search query
  // powers the specialties grid itself.
  const allSpecialtiesQuery = useAsync(() => catalogApi.listSpecialties(), 'specialties-all');
  const specialtiesQuery = useAsync(
    () => catalogApi.listSpecialties({ search: debounced }),
    `specialties|${debounced}`,
  );
  const doctorsQuery = useAsync(
    () => catalogApi.listDoctors({ search: debounced, specialtyId: specialtyId || undefined }),
    `doctors|${debounced}|${specialtyId}`,
  );

  const allSpecialties = useMemo(() => allSpecialtiesQuery.data ?? [], [allSpecialtiesQuery.data]);

  const specialtyNames = useMemo(() => {
    const map = new Map();
    allSpecialties.forEach((specialty) => map.set(specialty.id, specialty.name));
    return map;
  }, [allSpecialties]);

  const doctors = useMemo(
    () => sortDoctors(doctorsQuery.data ?? [], sort),
    [doctorsQuery.data, sort],
  );

  const hasFilters = search.trim() !== '' || specialtyId !== '';
  const clearFilters = () => {
    setSearch('');
    setSpecialtyId('');
  };

  return (
    <div className="page">
      <PageHeader
        title="التخصصات والأطباء"
        description="ابحث عن التخصص أو الطبيب المناسب ثم احجز موعدك مباشرة."
      />

      <div className="card">
        <SearchInput
          id="catalog-search"
          label="بحث فوري"
          value={search}
          onChange={setSearch}
          placeholder="اسم التخصص أو الطبيب…"
        />
      </div>

      <section aria-labelledby="specialties-heading">
        <SectionHeader
          id="specialties-heading"
          title="الأقسام والتخصصات"
          description={`${specialtiesQuery.data?.length ?? 0} تخصص`}
        />
        <AsyncState
          status={specialtiesQuery.status}
          error={specialtiesQuery.error}
          isEmpty={specialtiesQuery.data?.length === 0}
          emptyMessage="لا توجد تخصصات مطابقة للبحث."
          emptyAction={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                مسح البحث
              </Button>
            ) : undefined
          }
          onRetry={specialtiesQuery.reload}
        >
          <div className="grid grid--cards">
            {(specialtiesQuery.data ?? []).map((specialty) => (
              <SpecialtyCard key={specialty.id} specialty={specialty} />
            ))}
          </div>
        </AsyncState>
      </section>

      <section aria-labelledby="doctors-heading">
        <SectionHeader
          id="doctors-heading"
          title="الأطباء"
          description={`${doctors.length} طبيب`}
          actions={
            <>
              <label className="inline-field">
                <span className="sr-only">تصفية الأطباء حسب التخصص</span>
                <select
                  value={specialtyId}
                  onChange={(event) => setSpecialtyId(event.target.value)}
                >
                  <option value="">كل التخصصات</option>
                  {allSpecialties.map((specialty) => (
                    <option key={specialty.id} value={specialty.id}>
                      {specialty.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="inline-field">
                <span className="sr-only">ترتيب الأطباء</span>
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  {DOCTOR_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          }
        />
        <AsyncState
          status={doctorsQuery.status}
          error={doctorsQuery.error}
          isEmpty={doctors.length === 0}
          emptyMessage="لا يوجد أطباء مطابقون للبحث أو التصفية."
          emptyAction={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                مسح البحث
              </Button>
            ) : undefined
          }
          onRetry={doctorsQuery.reload}
        >
          <div className="grid grid--cards">
            {doctors.map((doctor) => (
              <DoctorCard
                key={doctor.id}
                doctor={doctor}
                specialtyName={specialtyNames.get(doctor.specialtyId)}
              />
            ))}
          </div>
        </AsyncState>
      </section>
    </div>
  );
}
