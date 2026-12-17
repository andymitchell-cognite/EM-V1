import type { ReactNode } from 'react';
import { useMemo, useState } from 'react';

import type { ProgressService } from '../services/progressService';

import { parseUrlState, SCurveContext, type HostStateApi } from './SCurveContext';

type SCurveStateProviderProps = {
  progressService: ProgressService;
  hostApi: HostStateApi | null;
  initialState?: string;
  children: ReactNode;
};

/** Shared storage for the S-curve view: render once near the root. */
export function SCurveStateProvider({ progressService, hostApi, initialState, children }: SCurveStateProviderProps) {
  const [discipline, setDiscipline] = useState(() => parseUrlState(initialState).discipline);
  const value = useMemo(
    () => ({ progressService, hostApi, discipline, setDiscipline }),
    [progressService, hostApi, discipline]
  );
  return <SCurveContext.Provider value={value}>{children}</SCurveContext.Provider>;
}
