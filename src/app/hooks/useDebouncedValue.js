/**
 * @file Debounces a rapidly changing value (e.g. search input, availability checks).
 */
import { useEffect, useState } from 'react';

/**
 * @template T
 * @param {T} value
 * @param {number} [delay=300] - Milliseconds.
 * @returns {T} The value, updated only after it stopped changing for `delay` ms.
 */
export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
