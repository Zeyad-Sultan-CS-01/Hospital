import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Minimal async-data hook providing loading / error / success states.
 *
 * Deliberately lightweight instead of adding React Query: the MVP has no
 * caching or background-refetch needs yet.
 *
 * @template T
 * @param {() => Promise<T>} asyncFn
 * @param {string} [key] stable key — re-runs the request when it changes
 * @returns {{ status: 'loading'|'success'|'error', data: T|null, error: Error|null, reload: () => void }}
 */
export function useAsync(asyncFn, key = '') {
  const fnRef = useRef(asyncFn);
  const requestIdRef = useRef(0);
  fnRef.current = asyncFn;

  const [state, setState] = useState({ status: 'loading', data: null, error: null });

  const run = useCallback(() => {
    const requestId = ++requestIdRef.current;
    setState((prev) => ({ status: 'loading', data: prev.data, error: null }));
    Promise.resolve()
      .then(() => fnRef.current())
      .then((data) => {
        if (requestId === requestIdRef.current) setState({ status: 'success', data, error: null });
      })
      .catch((error) => {
        if (requestId === requestIdRef.current) setState({ status: 'error', data: null, error });
      });
  }, []);

  useEffect(() => run(), [key, run]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.addEventListener('shifaa:appointments-change', run);
    return () => window.removeEventListener('shifaa:appointments-change', run);
  }, [run]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.addEventListener('shifaa:visits-change', run);
    return () => window.removeEventListener('shifaa:visits-change', run);
  }, [run]);

  return { status: state.status, data: state.data, error: state.error, reload: run };
}
