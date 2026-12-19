/**
 * Loading indicator with an accessible live-region message.
 * @param {{ message?: string, size?: 'sm'|'lg' }} props
 */
export default function LoadingState({ message = 'جارٍ التحميل…', size }) {
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      <span className={`spinner ${size ? `spinner--${size}` : ''}`.trim()} aria-hidden="true" />
      {message}
    </div>
  );
}
