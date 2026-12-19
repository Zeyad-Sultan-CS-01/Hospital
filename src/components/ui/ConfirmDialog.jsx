import { useRef } from 'react';
import { useDialogA11y } from '../../hooks/useDialogA11y.js';
import Button from './Button.jsx';

/**
 * Accessible confirmation dialog (role=dialog, aria-modal) built on the shared
 * dialog behaviour hook (Escape close, focus trap, focus restore, scroll lock).
 * Used before destructive actions such as cancelling an appointment.
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'تأكيد',
  cancelLabel = 'تراجع',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}) {
  const confirmRef = useRef(null);
  const dialogRef = useRef(null);

  useDialogA11y({ open, onClose: onCancel, dialogRef, initialFocusRef: confirmRef });

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onCancel} role="presentation">
      <div
        ref={dialogRef}
        className="modal modal--sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title">{title}</h2>
        <p id="confirm-message">{message}</p>
        <div className="row">
          <Button ref={confirmRef} variant={tone} onClick={onConfirm} loading={busy}>
            {busy ? 'جارٍ التنفيذ…' : confirmLabel}
          </Button>
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
