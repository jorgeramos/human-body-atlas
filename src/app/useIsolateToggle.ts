import { useCallback } from 'react';
import { useStore } from 'jotai';
import { hiddenAtom } from '@/core/state/atoms';
import { useEngine } from './useEngine';
import { useMachines } from './machines';

/** Send ISOLATE with a snapshot of the current visibility + camera (restored on toggle-off). */
export function useIsolateToggle() {
  const engine = useEngine();
  const store = useStore();
  const { isolate } = useMachines();
  return useCallback(
    (id: string) => isolate.send({ type: 'ISOLATE', id, snapshot: { hidden: store.get(hiddenAtom), camera: engine.cameraPose() } }),
    [engine, store, isolate],
  );
}
