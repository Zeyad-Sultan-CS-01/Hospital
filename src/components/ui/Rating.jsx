/**
 * Read-only rating display (e.g. 4.8 / 5).
 * Renders nothing when no rating is available, so callers never have to invent
 * or show a placeholder score.
 */
export default function Rating({ value, max = 5 }) {
  const rating = Number(value);
  if (!Number.isFinite(rating) || rating <= 0) return null;

  return (
    <span className="rating" aria-label={`التقييم ${rating} من ${max}`}>
      <span aria-hidden="true">★</span> {rating.toFixed(1)}
    </span>
  );
}
