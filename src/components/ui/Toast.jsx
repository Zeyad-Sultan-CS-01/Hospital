/**
 * Single toast notification. Error toasts use role="alert" (assertive), all
 * others use role="status" (polite).
 *
 * @param {{
 *   toast: { id: number, message: string, tone?: 'info'|'success'|'warning'|'error' },
 *   onDismiss: (id: number) => void,
 * }} props
 */
export default function Toast({ toast, onDismiss }) {
  const { id, message, tone = 'info' } = toast;

  return (
    <div className={`toast toast--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span className="toast__message">{message}</span>
      <button
        type="button"
        className="toast__close"
        aria-label="إغلاق الإشعار"
        onClick={() => onDismiss(id)}
      >
        ×
      </button>
    </div>
  );
}

/**
 * Fixed-position stack that hosts the active toasts.
 *
 * @param {{
 *   toasts: Array<{ id: number, message: string, tone?: string }>,
 *   onDismiss: (id: number) => void,
 * }} props
 */
export function ToastViewport({ toasts, onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-viewport" role="region" aria-label="الإشعارات">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
