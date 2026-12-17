import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { SCurvePoint } from '../domain/progress';

import { formatDate, formatPercent, monthTicks } from './chartFormat';
import { SCurveChart } from './SCurveChart';

const points: SCurvePoint[] = [
  { date: '2026-01-26', plan: 0, forecast: 0, actual: 0 },
  { date: '2026-02-02', plan: 50, forecast: 40, actual: 40 },
  { date: '2026-02-09', plan: 100, forecast: 90, actual: null },
];

describe('chart helpers', () => {
  it('places one tick at the first week of each month', () => {
    expect(monthTicks(points)).toEqual(['2026-01-26', '2026-02-02']);
    expect(monthTicks([])).toEqual([]);
  });

  it('formats percentages and passes through non-numbers', () => {
    expect(formatPercent(42.123)).toBe('42.1%');
    expect(formatPercent('n/a')).toBe('n/a');
  });

  it('formats dates and leaves invalid input unchanged', () => {
    expect(formatDate('2026-02-02')).toMatch(/2026/);
    expect(formatDate('2026-02-02', 'month')).toMatch(/26/);
    expect(formatDate('not-a-date')).toBe('not-a-date');
  });
});

describe(SCurveChart.name, () => {
  it('renders an accessible chart container', () => {
    render(<SCurveChart points={points} statusDate="2026-02-02" title="Overall progress" />);
    expect(screen.getByLabelText(/Overall progress: cumulative plan, forecast and actual/)).toBeInTheDocument();
  });
});
