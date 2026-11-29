import { useRef, useState } from 'react';

/**
 * Run a save at most once at a time. The ref closes the gap before React has redrawn the button as disabled,
 * so taps that land in the same instant cannot save twice.
 */
export function useOnce(): { busy: boolean; once: (task: () => Promise<unknown>) => void } {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const once = (task: () => Promise<unknown>): void => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    void task().finally(() => { running.current = false; setBusy(false); });
  };
  return { busy, once };
}
