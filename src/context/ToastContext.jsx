import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ToastViewport } from '../components/ui/Toast.jsx';

/**
 * @typedef {Object} ToastOptions
 * @property {'info'|'success'|'warning'|'error'} [tone]
 * @property {number} [duration] auto-dismiss delay in ms (0 disables auto-dismiss)
 *
 * @typedef {Object} ToastApi
 * @property {(message: string, options?: ToastOptions) => number} toast
 * @property {(id: number) => void} dismiss
 * @property {Array<{ id: number, message: string, tone: string }>} toasts
 */

export const ToastContext = createContext(null);

/**
 * Provides the toast queue to the whole app and renders the toast viewport.
 * @param {{ children: import('react').ReactNode }} props
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (message, options = {}) => {
      const { tone = 'info', duration = 4000 } = options;
      idRef.current += 1;
      const id = idRef.current;
      setToasts((current) => [...current, { id, message, tone }]);
      if (duration > 0) {
        timersRef.current.set(
          id,
          setTimeout(() => dismiss(id), duration),
        );
      }
      return id;
    },
    [dismiss],
  );

  // Clear any pending auto-dismiss timers on unmount.
  useEffect(
    () => () => {
      timersRef.current.forEach((timer) => clearTimeout(timer));
      timersRef.current.clear();
    },
    [],
  );

  const value = useMemo(() => ({ toast, dismiss, toasts }), [toast, dismiss, toasts]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}
