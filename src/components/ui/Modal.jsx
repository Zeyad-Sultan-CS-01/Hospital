import { useId, useRef } from 'react';
import { useDialogA11y } from '../../hooks/useDialogA11y.js';

/**
 * Accessible modal dialog (role=dialog, aria-modal) with a title, optional
 * description, optional footer actions and a close button.
 * Escape / backdrop click / close button all call `onClose`.
 *
 * @param {{
 *   open: boolean,
 *   onClose?: () => void,
 *   title?: string,
 *   description?: string,
 *   size?: 'sm'|'md'|'lg',
 *   footer?: import('react').ReactNode,
 *   className?: string,
 *   children?: import('react').ReactNode,
 * }} props
 */
export default function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  className = '',
  children,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useDialogA11y({ open, onClose, dialogRef });

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className={`modal modal--${size} ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal__header">
          {title ? (
            <h2 id={titleId} className="modal__title">
              {title}
            </h2>
          ) : (
            <span />
          )}
          <button type="button" className="modal__close" aria-label="إغلاق" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="modal__body">
          {description && (
            <p id={descriptionId} className="muted">
              {description}
            </p>
          )}
          {children}
        </div>

        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </div>
  );
}
