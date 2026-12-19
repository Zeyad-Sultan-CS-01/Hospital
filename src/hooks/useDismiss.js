import { useEffect } from 'react';

/**
 * Closes a popover/menu when the user clicks outside it or presses Escape.
 * Shared by the topbar user menu and notifications menu.
 *
 * @param {{ open: boolean, onClose: () => void, ref: import('react').RefObject<HTMLElement> }} options
 */
export function useDismiss({ open, onClose, ref }) {
  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onClose();
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, ref]);
}
