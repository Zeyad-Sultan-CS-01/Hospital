import { useEffect, useState } from 'react';

/**
 * Debounce a fast-changing value (e.g. a search box) so downstream queries
 * do not fire on every keystroke.
 * @template T
 * @param {T} value
 * @param {number} [delay]
 */
export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
