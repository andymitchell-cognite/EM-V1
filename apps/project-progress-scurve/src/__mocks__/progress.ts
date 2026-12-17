import type { ProgressRecord } from '../domain/progress';

export function makeRecord(overrides: Partial<ProgressRecord> = {}): ProgressRecord {
  return {
    projectCode: 'HO-TEST-01',
    discipline: 'Piping',
    reportingDate: '2026-01-05',
    disciplineWeight: 0.5,
    planPercent: 20,
    forecastPercent: 18,
    actualPercent: 18,
    ...overrides,
  };
}

export const sampleRecords: ProgressRecord[] = [
  makeRecord({ discipline: 'Piping', reportingDate: '2026-01-05', planPercent: 20, forecastPercent: 18, actualPercent: 18 }),
  makeRecord({ discipline: 'Hull', reportingDate: '2026-01-05', planPercent: 40, forecastPercent: 30, actualPercent: 30 }),
  makeRecord({ discipline: 'Piping', reportingDate: '2026-01-12', planPercent: 100, forecastPercent: 90, actualPercent: null }),
  makeRecord({ discipline: 'Hull', reportingDate: '2026-01-12', planPercent: 100, forecastPercent: 100, actualPercent: null }),
];
