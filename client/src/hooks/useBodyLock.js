import { useEffect } from 'react';

/**
 * useBodyLock
 * Locks <body> scroll (overflow: hidden) while a modal is open.
 * Restores original overflow on cleanup (unmount / modal close).
 * Import and call this at the top of every modal component.
 */
export default function useBodyLock(active = true) {
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);
}
