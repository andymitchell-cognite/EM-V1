/** One ProgressRecord node from the dm_project_progress data model. Percentages are cumulative (0-100). */
export type ProgressRecord = {
  projectCode: string;
  discipline: string;
  reportingDate: string; // ISO date, yyyy-mm-dd
  disciplineWeight: number | null;
  planPercent: number | null;
  forecastPercent: number | null;
  actualPercent: number | null;
};

export type SCurvePoint = {
  date: string;
  plan: number | null;
  forecast: number | null;
  actual: number | null;
};

export type SCurveSummary = {
  statusDate: string | null;
  plan: number | null;
  actual: number | null;
  /** Actual minus plan at the status date, in percentage points. */
  variance: number | null;
  /** Schedule performance index: actual / plan at the status date. */
  spi: number | null;
  plannedFinish: string | null;
  forecastFinish: string | null;
};

export const ALL_DISCIPLINES = 'All disciplines';
const COMPLETE = 99.95;

export function listDisciplines(records: ProgressRecord[]): string[] {
  return [...new Set(records.map((r) => r.discipline))].sort();
}

type Series = 'planPercent' | 'forecastPercent' | 'actualPercent';

/**
 * Weighted average of one series across the given records for a single date.
 * Returns null unless every record has a value, so the overall curve never mixes
 * disciplines that have reported with ones that have not.
 */
function weighted(records: ProgressRecord[], key: Series): number | null {
  let total = 0;
  let weightSum = 0;
  for (const r of records) {
    const value = r[key];
    if (value === null) return null;
    const w = r.disciplineWeight ?? 1;
    total += w * value;
    weightSum += w;
  }
  return weightSum > 0 ? total / weightSum : null;
}

/** Builds the S-curve for one discipline, or the weighted roll-up of all disciplines. */
export function buildSCurve(records: ProgressRecord[], discipline: string = ALL_DISCIPLINES): SCurvePoint[] {
  const selected = discipline === ALL_DISCIPLINES ? records : records.filter((r) => r.discipline === discipline);
  const byDate = new Map<string, ProgressRecord[]>();
  for (const r of selected) {
    const list = byDate.get(r.reportingDate) ?? [];
    list.push(r);
    byDate.set(r.reportingDate, list);
  }
  return [...byDate.keys()].sort().map((date) => {
    const rows = byDate.get(date) ?? [];
    return {
      date,
      plan: weighted(rows, 'planPercent'),
      forecast: weighted(rows, 'forecastPercent'),
      actual: weighted(rows, 'actualPercent'),
    };
  });
}

function firstComplete(points: SCurvePoint[], key: 'plan' | 'forecast'): string | null {
  return points.find((p) => (p[key] ?? 0) >= COMPLETE)?.date ?? null;
}

export function summarize(points: SCurvePoint[]): SCurveSummary {
  const latest = [...points].reverse().find((p) => p.actual !== null) ?? null;
  const plan = latest?.plan ?? null;
  const actual = latest?.actual ?? null;
  return {
    statusDate: latest?.date ?? null,
    plan,
    actual,
    variance: plan !== null && actual !== null ? actual - plan : null,
    spi: plan !== null && actual !== null && plan > 0 ? actual / plan : null,
    plannedFinish: firstComplete(points, 'plan'),
    forecastFinish: firstComplete(points, 'forecast'),
  };
}
