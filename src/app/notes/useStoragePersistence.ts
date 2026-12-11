import { useEffect, useState } from 'react';

/**
 * Ask the browser to keep this site's storage (notes + media) from being evicted
 * under storage pressure. Requested once the user has notes worth protecting.
 */
export function useStoragePersistence(hasData: boolean): boolean {
  const [persisted, setPersisted] = useState(false);
  useEffect(() => {
    const storage = navigator.storage;
    if (!storage?.persisted) return;
    let alive = true;
    (async () => {
      let ok = await storage.persisted();
      if (!ok && hasData && storage.persist) ok = await storage.persist();
      if (alive) setPersisted(ok);
    })().catch(() => {});
    return () => {
      alive = false;
    };
  }, [hasData]);
  return persisted;
}
