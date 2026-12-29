'use client';

import { useEffect, useState } from 'react';

/**
 * Debounces a fast-changing value (e.g. search input) before triggering
 * expensive filtering or network requests.
 */
export function useDebounce<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, Math.max(0, delayMs));
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
