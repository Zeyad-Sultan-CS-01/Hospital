/**
 * Dashboard statistic tile. When `onClick` is provided it renders as a button
 * (e.g. clicking a reception counter applies that status filter), otherwise as
 * a plain presentational tile.
 *
 * @param {{
 *   label: string,
 *   value: import('react').ReactNode,
 *   tone?: 'neutral'|'primary'|'success'|'warning'|'danger'|'info',
 *   hint?: string,
 *   active?: boolean,
 *   onClick?: () => void,
 * }} props
 */
export default function StatCard({
  label,
  value,
  tone = 'neutral',
  hint,
  active = false,
  onClick,
}) {
  const className = `stat stat--${tone} ${active ? 'is-active' : ''}`.trim();

  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick} aria-pressed={active}>
        <span className="stat__value">{value}</span>
        <span className="stat__label">{label}</span>
        {hint && <span className="stat__hint">{hint}</span>}
      </button>
    );
  }

  return (
    <div className={className}>
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
      {hint && <span className="stat__hint">{hint}</span>}
    </div>
  );
}
