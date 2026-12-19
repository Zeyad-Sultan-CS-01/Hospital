import { useContext } from 'react';
import { ToastContext } from '../context/ToastContext.jsx';

/**
 * Trigger toast notifications. Must be used inside <ToastProvider>.
 * @returns {{ toast: (message: string, options?: { tone?: string, duration?: number }) => number, dismiss: (id: number) => void, toasts: Array<{ id: number, message: string, tone: string }> }}
 */
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a <ToastProvider>.');
  }
  return context;
}
