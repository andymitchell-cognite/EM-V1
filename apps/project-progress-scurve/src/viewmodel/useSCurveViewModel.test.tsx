import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sampleRecords } from '../__mocks__/progress';
import { ALL_DISCIPLINES } from '../domain/progress';
import type { ProgressService } from '../services/progressService';

import { parseUrlState, type HostStateApi } from './SCurveContext';
import { SCurveStateProvider } from './SCurveStateProvider';
import { useSCurveViewModel } from './useSCurveViewModel';

describe(useSCurveViewModel.name, () => {
  let service: ProgressService;
  let hostApi: HostStateApi;

  beforeEach(() => {
    service = { listRecords: vi.fn(() => Promise.resolve(sampleRecords)) };
    hostApi = { syncInternalState: vi.fn(() => Promise.resolve(true)) };
  });

  it('is loading until records arrive', () => {
    service.listRecords = vi.fn(() => new Promise<never>(() => undefined));
    const { result } = renderHook(() => useSCurveViewModel(), { wrapper: makeWrapper(service, hostApi) });
    expect(result.current.status).toBe('loading');
  });

  it('derives the overall curve, disciplines and summary', async () => {
    const { result } = renderHook(() => useSCurveViewModel(), { wrapper: makeWrapper(service, hostApi) });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    expect(result.current.disciplines).toEqual([ALL_DISCIPLINES, 'Hull', 'Piping']);
    expect(result.current.projectCode).toBe('HO-TEST-01');
    expect(result.current.points[0]).toMatchObject({ plan: 30, actual: 24 });
    expect(result.current.summary.variance).toBe(-6);
  });

  it('reports errors', async () => {
    service.listRecords = vi.fn(() => Promise.reject(new Error('Access denied')));
    const { result } = renderHook(() => useSCurveViewModel(), { wrapper: makeWrapper(service, hostApi) });
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('Access denied');
  });

  it('reports an empty state when there are no records', async () => {
    service.listRecords = vi.fn(() => Promise.resolve([]));
    const { result } = renderHook(() => useSCurveViewModel(), { wrapper: makeWrapper(service, hostApi) });
    await waitFor(() => expect(result.current.status).toBe('empty'));
  });

  it('selects a discipline and syncs it to the host URL', async () => {
    const { result } = renderHook(() => useSCurveViewModel(), { wrapper: makeWrapper(service, hostApi) });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    act(() => result.current.selectDiscipline('Hull'));

    expect(result.current.discipline).toBe('Hull');
    expect(result.current.points.map((p) => p.plan)).toEqual([40, 100]);
    expect(hostApi.syncInternalState).toHaveBeenCalledWith(JSON.stringify({ discipline: 'Hull' }));
  });

  it('restores the discipline from initial state and ignores unknown ones', async () => {
    const restored = renderHook(() => useSCurveViewModel(), {
      wrapper: makeWrapper(service, hostApi, JSON.stringify({ discipline: 'Piping' })),
    });
    await waitFor(() => expect(restored.result.current.discipline).toBe('Piping'));

    const unknown = renderHook(() => useSCurveViewModel(), {
      wrapper: makeWrapper(service, hostApi, JSON.stringify({ discipline: 'Gone' })),
    });
    await waitFor(() => expect(unknown.result.current.status).toBe('ready'));
    expect(unknown.result.current.discipline).toBe(ALL_DISCIPLINES);
  });
});

describe('parseUrlState', () => {
  it('falls back to all disciplines for missing or malformed state', () => {
    expect(parseUrlState(undefined).discipline).toBe(ALL_DISCIPLINES);
    expect(parseUrlState('{not json').discipline).toBe(ALL_DISCIPLINES);
    expect(parseUrlState('{"discipline":3}').discipline).toBe(ALL_DISCIPLINES);
  });
});

function makeWrapper(service: ProgressService, hostApi: HostStateApi, initialState?: string): ComponentType<{ children: ReactNode }> {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <SCurveStateProvider progressService={service} hostApi={hostApi} initialState={initialState}>
          {children}
        </SCurveStateProvider>
      </QueryClientProvider>
    );
  };
}
