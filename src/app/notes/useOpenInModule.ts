import { useCallback } from 'react';
import { useSetAtom } from 'jotai';
import type { Note } from '@/core/model/notes';
import { pendingFocusAtom } from '@/core/state/atoms';
import { findModule, moduleForFeatures } from '@/hub/model/catalog';
import { navigate } from '@/hub/router';
import { useEngineOptional } from '../useEngine';

/** The module a note belongs to (by context, else by its linked features). */
export function noteModule(n: Pick<Note, 'context' | 'features'>) {
  return (n.context?.module ? findModule(n.context.module) : undefined) ?? moduleForFeatures(n.features);
}

/**
 * Explicit navigation from notes into a module: inside a 3D module it just selects &
 * zooms; elsewhere (hub notes page) it opens the module and focuses once it's ready.
 */
export function useOpenInModule() {
  const engine = useEngineOptional();
  const setPending = useSetAtom(pendingFocusAtom);
  const openFeature = useCallback(
    (feature: string, note?: Pick<Note, 'context' | 'features'>) => {
      if (engine) {
        engine.select(feature);
        engine.focus(feature);
        return;
      }
      const route = (note ? noteModule(note) : moduleForFeatures([feature]))?.route;
      if (!route) return;
      setPending(feature);
      navigate(route);
    },
    [engine, setPending],
  );
  const openModule = useCallback((note: Pick<Note, 'context' | 'features'>) => {
    const route = noteModule(note)?.route;
    if (route) navigate(route);
  }, []);
  return { inModule: !!engine, openFeature, openModule };
}
