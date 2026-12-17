import { useQuery } from '@tanstack/react-query';
import { useCallback, useContext, useMemo } from 'react';

import {
  ALL_DISCIPLINES,
  buildSCurve,
  listDisciplines,
  summarize,
  type SCurvePoint,
  type SCurveSummary,
} from '../domain/progress';

import { SCurveContext, type SCurveUrlState } from './SCurveContext';

export type SCurveViewModel = {
  status: 'loading' | 'error' | 'empty' | 'ready';
  error: string | null;
  projectCode: string | null;
  disciplines: string[];
  discipline: string;
  selectDiscipline: (discipline: string) => void;
  points: SCurvePoint[];
  summary: SCurveSummary;
  retry: () => void;
};

export function useSCurveViewModel(): SCurveViewModel {
  const context = useContext(SCurveContext);
  if (!context) throw new Error('useSCurveViewModel must be used inside SCurveStateProvider');
  const { progressService, hostApi, discipline, setDiscipline } = context;

  const query = useQuery({
    queryKey: ['progress-records'],
    queryFn: () => progressService.listRecords(),
  });
  const records = useMemo(() => query.data ?? [], [query.data]);

  const disciplines = useMemo(() => [ALL_DISCIPLINES, ...listDisciplines(records)], [records]);
  // A discipline from a shared link that no longer exists falls back to the roll-up.
  const active = disciplines.includes(discipline) ? discipline : ALL_DISCIPLINES;
  const points = useMemo(() => buildSCurve(records, active), [records, active]);
  const summary = useMemo(() => summarize(points), [points]);

  const selectDiscipline = useCallback(
    (next: string) => {
      setDiscipline(next);
      void hostApi?.syncInternalState(JSON.stringify({ discipline: next } satisfies SCurveUrlState));
    },
    [hostApi, setDiscipline]
  );

  const { refetch } = query;
  const retry = useCallback(() => void refetch(), [refetch]);

  let status: SCurveViewModel['status'] = 'ready';
  if (query.isPending) status = 'loading';
  else if (query.isError) status = 'error';
  else if (records.length === 0) status = 'empty';

  return {
    status,
    error: query.error ? query.error.message : null,
    projectCode: records[0]?.projectCode ?? null,
    disciplines,
    discipline: active,
    selectDiscipline,
    points,
    summary,
    retry,
  };
}
