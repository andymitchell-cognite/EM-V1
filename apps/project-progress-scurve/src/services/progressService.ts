import type { CogniteClient } from '@cognite/sdk';

import type { ProgressRecord } from '../domain/progress';

export const PROGRESS_VIEW = { space: 'sp_project_progress', externalId: 'ProgressRecord', version: 'v1' } as const;
export const PROGRESS_INSTANCE_SPACE = 'inst_project_progress';

export interface ProgressService {
  listRecords(): Promise<ProgressRecord[]>;
}

type InstancesClient = Pick<CogniteClient['instances'], 'list'>;

const MAX_PAGES = 50; // 50 x 1000 records: guards against an unbounded read

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function parseRecord(properties: Record<string, unknown> | undefined): ProgressRecord | null {
  if (!properties) return null;
  const { projectCode, discipline, reportingDate } = properties;
  if (typeof projectCode !== 'string' || typeof discipline !== 'string' || typeof reportingDate !== 'string') {
    return null;
  }
  return {
    projectCode,
    discipline,
    reportingDate,
    disciplineWeight: num(properties.disciplineWeight),
    planPercent: num(properties.planPercent),
    forecastPercent: num(properties.forecastPercent),
    actualPercent: num(properties.actualPercent),
  };
}

const VIEW_KEY = `${PROGRESS_VIEW.externalId}/${PROGRESS_VIEW.version}`;

class CdfProgressService implements ProgressService {
  constructor(private readonly instances: InstancesClient) {}

  async listRecords(): Promise<ProgressRecord[]> {
      const records: ProgressRecord[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_PAGES; page++) {
        const response = await this.instances.list({
          instanceType: 'node',
          sources: [{ source: { type: 'view', ...PROGRESS_VIEW } }],
          filter: { equals: { property: ['node', 'space'], value: PROGRESS_INSTANCE_SPACE } },
          limit: 1000,
          cursor,
        });
        for (const item of response.items) {
          const props: unknown = item.properties?.[PROGRESS_VIEW.space]?.[VIEW_KEY];
          const parsed = parseRecord(isRecord(props) ? props : undefined);
          if (parsed) records.push(parsed);
        }
        cursor = response.nextCursor ?? undefined;
        if (!cursor) break;
      }
      return records;
  }
}

export function createCdfProgressService(instances: InstancesClient): ProgressService {
  return new CdfProgressService(instances);
}
