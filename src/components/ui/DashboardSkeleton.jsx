import Skeleton from './Skeleton.jsx';

const REGION_LABEL = 'جارٍ تحميل البيانات';

/**
 * Loading skeleton for dashboard sections. `variant` matches the shape of the
 * content being loaded so the layout does not jump when data arrives.
 *
 * @param {{ variant?: 'stats'|'cards'|'table' }} props
 */
export default function DashboardSkeleton({ variant = 'stats' }) {
  if (variant === 'cards') {
    return (
      <div className="grid grid--cards" role="status" aria-live="polite" aria-label={REGION_LABEL}>
        {[0, 1, 2].map((index) => (
          <div key={index} className="card skeleton-card">
            <Skeleton width="55%" height="1rem" />
            <Skeleton width="80%" height="0.8rem" />
            <Skeleton width="65%" height="0.8rem" />
            <Skeleton width="45%" height="1.9rem" radius="var(--radius)" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'table') {
    return (
      <div
        className="card skeleton-card"
        role="status"
        aria-live="polite"
        aria-label={REGION_LABEL}
      >
        {[0, 1, 2, 3, 4].map((index) => (
          <Skeleton key={index} height="1.25rem" />
        ))}
      </div>
    );
  }

  return (
    <div className="stat-grid" role="status" aria-live="polite" aria-label={REGION_LABEL}>
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="stat">
          <Skeleton width="42%" height="1.7rem" />
          <Skeleton width="70%" height="0.8rem" />
        </div>
      ))}
    </div>
  );
}
