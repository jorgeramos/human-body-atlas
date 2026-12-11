import { useSyncExternalStore } from 'react';

/**
 * Minimal hash router (works on GitHub Pages without server rewrites).
 * Routes look like `#/anatomy/cardiovascular`; empty hash = landing page.
 */
const read = () => window.location.hash.replace(/^#/, '') || '/';

export function useHashRoute(): string {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('hashchange', cb);
      return () => window.removeEventListener('hashchange', cb);
    },
    read,
  );
}

export function navigate(path: string): void {
  window.location.hash = path === '/' ? '' : path;
  if (path === '/') history.replaceState(null, '', window.location.pathname + window.location.search);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
