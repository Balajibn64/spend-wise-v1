import { useCallback, useSyncExternalStore } from 'react';

/** A very small hash router: "#/people", "#/person/abc". Hash routing needs no server setup, so it works on any static host. */
const subscribe = (cb: () => void): (() => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const read = (): string => window.location.hash.replace(/^#/, '') || '/';

export interface Nav {
  path: string;
  /** "/person/abc" becomes ["person", "abc"]. */
  seg: string[];
  go: (to: string) => void;
  replace: (to: string) => void;
  back: (fallback?: string) => void;
}

export function useRoute(): Nav {
  const path = useSyncExternalStore(subscribe, read, () => '/');
  const go = useCallback((to: string) => { window.location.hash = to; }, []);
  const replace = useCallback((to: string) => { window.location.replace(`#${to}`); }, []);
  const back = useCallback((fallback = '/') => {
    if (window.history.length > 1) window.history.back();
    else window.location.hash = fallback;
  }, []);
  return { path, seg: path.split('/').filter(Boolean), go, replace, back };
}
