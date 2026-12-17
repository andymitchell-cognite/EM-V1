import { describe, expect, it, vi } from 'vitest';

import { createCdfProgressService, parseRecord } from './progressService';

const props = {
  projectCode: 'P1',
  discipline: 'Piping',
  reportingDate: '2026-01-05',
  disciplineWeight: 0.2,
  planPercent: 10,
  forecastPercent: 9,
  actualPercent: null,
};

function node(properties: Record<string, unknown>) {
  return { properties: { sp_project_progress: { 'ProgressRecord/v1': properties } } };
}

describe('parseRecord', () => {
  it('parses a complete record and keeps empty actuals as null', () => {
    expect(parseRecord(props)).toEqual({ ...props, actualPercent: null });
  });

  it('rejects records without required fields', () => {
    expect(parseRecord({ ...props, discipline: undefined })).toBeNull();
    expect(parseRecord(undefined)).toBeNull();
  });
});

describe('createCdfProgressService', () => {
  it('pages through all results from the ProgressRecord view', async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce({ items: [node(props)], nextCursor: 'next' })
      .mockResolvedValueOnce({ items: [node({ ...props, reportingDate: '2026-01-12' })], nextCursor: undefined });
    const service = createCdfProgressService({ list });

    const records = await service.listRecords();

    expect(records.map((r) => r.reportingDate)).toEqual(['2026-01-05', '2026-01-12']);
    expect(list).toHaveBeenCalledTimes(2);
    expect(list.mock.calls[1][0]).toMatchObject({ cursor: 'next', instanceType: 'node' });
  });

  it('propagates API errors', async () => {
    const service = createCdfProgressService({ list: vi.fn().mockRejectedValue(new Error('403')) });
    await expect(service.listRecords()).rejects.toThrow('403');
  });
});
