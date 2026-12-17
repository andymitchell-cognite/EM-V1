import type { ChartConfig } from '@cognite/aura/chart';

import type { SCurvePoint } from '../domain/progress';

export const chartConfig = {
  plan: { label: 'Plan', color: 'var(--color-chart-1-450)' },
  forecast: { label: 'Forecast', color: 'var(--color-chart-2-450)' },
  actual: { label: 'Actual', color: 'var(--color-chart-3-450)' },
} satisfies ChartConfig;

const monthFormat = new Intl.DateTimeFormat(undefined, { month: 'short', year: '2-digit', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatDate(iso: string, style: 'month' | 'day' = 'day'): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return (style === 'month' ? monthFormat : dayFormat).format(date);
}

export function formatPercent(value: string | number): string {
  return typeof value === 'number' ? `${value.toFixed(1)}%` : String(value);
}

/** Dates of the first reporting week in each month, used as x-axis ticks. */
export function monthTicks(points: SCurvePoint[]): string[] {
  const ticks: string[] = [];
  let lastMonth = '';
  for (const p of points) {
    const month = p.date.slice(0, 7);
    if (month !== lastMonth) ticks.push(p.date);
    lastMonth = month;
  }
  return ticks;
}
