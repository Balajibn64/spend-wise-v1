import { useEffect, useRef, useState } from 'react';

/** Motion is for people who have not asked for less of it, and never in tests. */
export const canAnimate = (): boolean =>
  import.meta.env.MODE !== 'test' && typeof window !== 'undefined' && typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A figure that counts to its new value instead of jumping, like the numbers in iPhone apps. Counts up from nothing when its screen opens. */
export function useCountUp(target: number, ms = 650): number {
  const [shown, setShown] = useState(() => (canAnimate() ? 0 : target));
  const current = useRef(shown);
  useEffect(() => {
    if (!canAnimate()) return undefined;
    const from = current.current;
    if (from === target) return undefined;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number): void => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      // whole rupees on the way, the exact figure at the end
      current.current = t < 1 ? Math.round((from + (target - from) * eased) / 100) * 100 : target;
      setShown(current.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);
  return canAnimate() ? shown : target;
}
