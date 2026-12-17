import type { HostAppAPI } from '@cognite/app-sdk';
import { createContext } from 'react';

import { ALL_DISCIPLINES } from '../domain/progress';
import type { ProgressService } from '../services/progressService';

export type HostStateApi = Pick<HostAppAPI, 'syncInternalState'>;

/** Host-synced UI state, serialised into the Fusion URL. */
export type SCurveUrlState = { discipline: string };

export type SCurveContextValue = {
  progressService: ProgressService;
  hostApi: HostStateApi | null;
  discipline: string;
  setDiscipline: (discipline: string) => void;
};

export const SCurveContext = createContext<SCurveContextValue | null>(null);

export function parseUrlState(initialState: string | undefined): SCurveUrlState {
  if (!initialState) return { discipline: ALL_DISCIPLINES };
  try {
    const parsed: unknown = JSON.parse(initialState);
    if (typeof parsed === 'object' && parsed !== null && 'discipline' in parsed && typeof parsed.discipline === 'string') {
      return { discipline: parsed.discipline };
    }
  } catch {
    // malformed state in the URL: fall back to defaults
  }
  return { discipline: ALL_DISCIPLINES };
}
