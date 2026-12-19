import { useEffect, useRef } from 'react';

/** Elements that can receive keyboard focus inside a dialog. */
export const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Shared accessibility behaviour for modal dialogs:
 * - Escape closes the dialog.
 * - Tab focus is trapped inside the dialog while open.
 * - Initial focus moves into the dialog.
 * - Focus returns to the previously focused element on close.
 * - Background scrolling is locked while open.
 *
 * Used by both <Modal> and <ConfirmDialog> so the behaviour lives in one place.
 *
 * @param {{
 *   open: boolean,
 *   onClose?: () => void,
 *   dialogRef: import('react').RefObject<HTMLElement>,
 *   initialFocusRef?: import('react').RefObject<HTMLElement>,
 * }} options
 */
export function useDialogA11y({ open, onClose, dialogRef, initialFocusRef }) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = dialog.querySelectorAll(FOCUSABLE_SELECTOR);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    const target = initialFocusRef?.current ?? dialog?.querySelector(FOCUSABLE_SELECTOR);
    target?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [open, dialogRef, initialFocusRef]);
}
