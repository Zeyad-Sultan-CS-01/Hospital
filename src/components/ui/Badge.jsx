const TONES = ['neutral', 'primary', 'success', 'warning', 'danger', 'info'];

/**
 * Generic status/severity pill. Domain badges (e.g. appointment status) map
 * their own values onto these tones so colour is defined in one place.
 *
 * @param {{ tone?: 'neutral'|'primary'|'success'|'warning'|'danger'|'info', className?: string, children?: import('react').ReactNode }} props
 */
export default function Badge({ tone = 'neutral', className = '', children, ...props }) {
  const safeTone = TONES.includes(tone) ? tone : 'neutral';

  return (
    <span className={`badge badge--${safeTone} ${className}`.trim()} {...props}>
      {children}
    </span>
  );
}
