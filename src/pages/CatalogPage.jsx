import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { catalogApi } from '../services/mockApi.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import ShifaaLogoMark from '../components/ui/ShifaaLogoMark.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Button from '../components/ui/Button.jsx';
import AsyncState from '../components/ui/AsyncState.jsx';
import SpecialtyCard from '../components/catalog/SpecialtyCard.jsx';
import DoctorCard from '../components/catalog/DoctorCard.jsx';
import Icon from '../components/ui/Icon.jsx';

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
  useDocumentTitle('حجز المواعيد والتخصصات الطبية');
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
      <section className="catalog-hero" aria-labelledby="catalog-hero-heading">
        <div className="catalog-hero__copy">
          <span className="catalog-hero__eyebrow">
            <Icon name="sparkles" size={16} /> رعاية صحية، بتجربة أوضح
          </span>
          <h1 id="catalog-hero-heading">موعدك الطبي يبدأ بخطوة بسيطة.</h1>
          <p>استكشف التخصصات والأطباء، واختر الموعد الذي يناسبك من خلال تجربة حجز سهلة ومنظمة.</p>
          <div className="catalog-hero__actions">
            <a className="btn btn--primary" href="#doctors">
              <Icon name="calendar" size={17} /> ابحث عن طبيب
            </a>
            <a className="btn btn--secondary" href="#specialties">
              تصفح التخصصات <Icon name="arrowLeft" size={17} />
            </a>
          </div>
          <div className="catalog-hero__trust">
            <span>
              <Icon name="checkCircle" size={17} /> اختر الطبيب والتخصص
            </span>
            <span>
              <Icon name="checkCircle" size={17} /> اعرض الأوقات المتاحة
            </span>
            <span>
              <Icon name="checkCircle" size={17} /> أكّد الموعد من حساب المريض
            </span>
          </div>
        </div>
        <div className="catalog-hero__visual">
          <img
            src="https://images.unsplash.com/photo-1666886573419-aaaca27447de?auto=format&fit=crop&w=1280&q=85"
            alt="طبيب يتحدث مع مريض خلال موعد طبي"
            // eslint-disable-next-line react/no-unknown-property
            fetchpriority="high"
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
          />
          <div className="catalog-hero__photo-caption">
            <span className="catalog-hero__caption-icon">
              <Icon name="heart" size={18} />
            </span>
            <span>
              <strong>تجربة رعاية مترابطة</strong>
              <small>من البحث عن تخصص إلى إدارة موعدك</small>
            </span>
          </div>
          <span className="catalog-hero__visual-orb" aria-hidden="true" />
        </div>
      </section>

      <div className="catalog-demo-note" role="note">
        <Icon name="info" size={17} />
        <span>شفاء هنا نسخة تجريبية ببيانات توضيحية. لا تُدخل معلومات طبية أو شخصية حقيقية.</span>
      </div>

      <div className="card catalog-search-card">
        <SearchInput
          id="catalog-search"
          label="بحث فوري"
          value={search}
          onChange={setSearch}
          placeholder="اسم التخصص أو الطبيب…"
        />
      </div>

      <section aria-labelledby="specialties-heading">
        <span id="specialties" className="catalog-anchor" aria-hidden="true" />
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
        <span id="doctors" className="catalog-anchor" aria-hidden="true" />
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

      <section className="catalog-services" aria-labelledby="catalog-services-heading">
        <div className="catalog-section-intro">
          <span className="catalog-hero__eyebrow">تجربة واضحة من البداية</span>
          <h2 id="catalog-services-heading">كل ما تحتاجه لإدارة موعدك</h2>
          <p>أدوات بسيطة تساعدك على الوصول إلى الخدمة المناسبة ومتابعة تفاصيل الحجز.</p>
        </div>
        <div className="catalog-service-grid">
          <article className="catalog-service-card">
            <span>
              <Icon name="search" size={21} />
            </span>
            <h3>اكتشف التخصصات</h3>
            <p>تعرّف على الأقسام المتاحة واختر الطبيب وفق احتياجك.</p>
          </article>
          <article className="catalog-service-card">
            <span>
              <Icon name="calendar" size={21} />
            </span>
            <h3>احجز بوضوح</h3>
            <p>راجع الأيام والأوقات المتاحة قبل تأكيد الموعد.</p>
          </article>
          <article className="catalog-service-card">
            <span>
              <Icon name="file" size={21} />
            </span>
            <h3>تابع مواعيدك</h3>
            <p>من حساب المريض يمكنك الاطلاع على الحجوزات وإدارتها.</p>
          </article>
        </div>
      </section>

      <section className="catalog-steps" aria-labelledby="catalog-steps-heading">
        <div>
          <span className="catalog-hero__eyebrow">ثلاث خطوات سهلة</span>
          <h2 id="catalog-steps-heading">من البحث إلى تأكيد الموعد</h2>
          <p>ابدأ باختيار التخصص، ثم راجع ملف الطبيب ومواعيده المتاحة.</p>
        </div>
        <ol>
          <li>
            <span>١</span>
            <div>
              <strong>اختر التخصص</strong>
              <small>استعرض الأقسام الطبية المتاحة.</small>
            </div>
          </li>
          <li>
            <span>٢</span>
            <div>
              <strong>راجع الأطباء</strong>
              <small>اطّلع على الملفات والتفاصيل المتوفرة.</small>
            </div>
          </li>
          <li>
            <span>٣</span>
            <div>
              <strong>حدّد موعدك</strong>
              <small>سجّل الدخول بحساب المريض لإتمام الحجز.</small>
            </div>
          </li>
        </ol>
      </section>

      <footer className="catalog-footer">
        <Link className="catalog-footer__brand" to="/">
          <ShifaaLogoMark className="catalog-footer__brand-mark" />
          شفاء <span>Shifaa</span>
        </Link>
        <p>منصة تجريبية لإدارة المواعيد الطبية — بيانات الأطباء والصور للعرض فقط.</p>
        <a href="https://unsplash.com/license" target="_blank" rel="noreferrer">
          مصدر الصور التوضيحية: Unsplash
        </a>
      </footer>
    </div>
  );
}
