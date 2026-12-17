import { describe, expect, it } from 'vitest';

import { ALL_DISCIPLINES, buildSCurve, listDisciplines, summarize, type ProgressRecord } from './progress';

function rec(discipline: string, date: string, weight: number, plan: number, forecast: number, actual: number | null): ProgressRecord {
  return {
    projectCode: 'P1',
    discipline,
    reportingDate: date,
    disciplineWeight: weight,
    planPercent: plan,
    forecastPercent: forecast,
    actualPercent: actual,
  };
}

const records: ProgressRecord[] = [
  rec('Piping', '2026-01-05', 0.25, 10, 8, 8),
  rec('Hull', '2026-01-05', 0.75, 20, 18, 18),
  rec('Piping', '2026-01-12', 0.25, 50, 40, null),
  rec('Hull', '2026-01-12', 0.75, 100, 100, null),
];

describe('listDisciplines', () => {
  it('returns unique sorted disciplines', () => {
    expect(listDisciplines(records)).toEqual(['Hull', 'Piping']);
  });
});

describe('buildSCurve', () => {
  it('weights disciplines for the overall curve', () => {
    const [first, second] = buildSCurve(records, ALL_DISCIPLINES);
    expect(first).toEqual({ date: '2026-01-05', plan: 17.5, forecast: 15.5, actual: 15.5 });
    expect(second.plan).toBe(87.5);
    expect(second.actual).toBeNull();
  });

  it('filters to a single discipline', () => {
    const points = buildSCurve(records, 'Piping');
    expect(points.map((p) => p.plan)).toEqual([10, 50]);
  });

  it('returns null actual when any discipline has not reported', () => {
    const partial = [rec('A', '2026-01-05', 1, 10, 10, 10), rec('B', '2026-01-05', 1, 10, 10, null)];
    expect(buildSCurve(partial)[0].actual).toBeNull();
  });

  it('returns an empty curve for no records', () => {
    expect(buildSCurve([])).toEqual([]);
  });
});

describe('summarize', () => {
  it('reports status at the latest actual and finish dates', () => {
    const summary = summarize(buildSCurve(records, 'Hull'));
    expect(summary).toMatchObject({
      statusDate: '2026-01-05',
      plan: 20,
      actual: 18,
      variance: -2,
      plannedFinish: '2026-01-12',
      forecastFinish: '2026-01-12',
    });
    expect(summary.spi).toBeCloseTo(0.9);
  });

  it('handles curves without actuals or completion', () => {
    const summary = summarize(buildSCurve(records, 'Piping').map((p) => ({ ...p, actual: null })));
    expect(summary).toMatchObject({ statusDate: null, variance: null, spi: null, plannedFinish: null });
  });
});
