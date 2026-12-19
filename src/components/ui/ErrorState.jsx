import Button from './Button.jsx';

/**
 * Error message with an optional retry action.
 * @param {{ message?: string, onRetry?: () => void, retryLabel?: string }} props
 */
export default function ErrorState({
  message = 'تعذّر تحميل البيانات.',
  onRetry,
  retryLabel = 'إعادة المحاولة',
}) {
  return (
    <div className="state state--error" role="alert">
      <p>{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
