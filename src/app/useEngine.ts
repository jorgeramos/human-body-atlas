import { createContext, useContext } from 'react';
import type { Engine } from '@/core/render/engine';
import type { CardioRuntime } from '@/modules/cardiovascular/render/runtime';

export const EngineContext = createContext<Engine | null>(null);
export const CardioContext = createContext<CardioRuntime | null>(null);

export function useEngine(): Engine {
  const e = useContext(EngineContext);
  if (!e) throw new Error('useEngine outside EngineContext');
  return e;
}

/** Engine if rendered inside a 3D module, else null (e.g. the hub notes page). */
export function useEngineOptional(): Engine | null {
  return useContext(EngineContext);
}

export function useCardio(): CardioRuntime {
  const c = useContext(CardioContext);
  if (!c) throw new Error('useCardio outside CardioContext');
  return c;
}
