import { Alert, AlertDescription } from '@cognite/aura/components/alert';
import { Badge } from '@cognite/aura/components/badge';
import { Button } from '@cognite/aura/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cognite/aura/components/card';
import { EmptyState, EmptyStateDescription, EmptyStateTitle } from '@cognite/aura/components/empty-state';
import { Label } from '@cognite/aura/components/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@cognite/aura/components/select';
import { Skeleton } from '@cognite/aura/components/skeleton';

import type { SCurveSummary } from '../domain/progress';
import { useSCurveViewModel } from '../viewmodel/useSCurveViewModel';

import { formatDate } from './chartFormat';
import { SCurveChart } from './SCurveChart';

function pct(value: number | null): string {
  return value === null ? '–' : `${value.toFixed(1)}%`;
}

function Kpi({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
      </CardHeader>
    </Card>
  );
}

function KpiRow({ summary }: { summary: SCurveSummary }) {
  const variance = summary.variance;
  const behind = variance !== null && variance < 0;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Kpi
        label="Actual complete"
        value={pct(summary.actual)}
        detail={summary.statusDate ? `As of ${formatDate(summary.statusDate)}` : 'No actuals reported'}
      />
      <Kpi label="Planned complete" value={pct(summary.plan)} detail="At the status date" />
      <Kpi
        label="Variance"
        value={variance === null ? '–' : `${variance > 0 ? '+' : ''}${variance.toFixed(1)} pts`}
        detail={summary.spi === null ? undefined : `SPI ${summary.spi.toFixed(2)}${behind ? ' · behind plan' : ''}`}
      />
      <Kpi
        label="Forecast finish"
        value={summary.forecastFinish ? formatDate(summary.forecastFinish) : 'Beyond horizon'}
        detail={summary.plannedFinish ? `Planned ${formatDate(summary.plannedFinish)}` : undefined}
      />
    </div>
  );
}

export function SCurveView() {
  const vm = useSCurveViewModel();

  return (
    <main className="min-h-screen bg-muted/50 text-foreground">
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">Project progress</h1>
              {vm.projectCode && (
                <Badge variant="nordic" background>
                  {vm.projectCode}
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground">Cumulative plan, forecast and actual percent complete by week.</p>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="discipline-select">Discipline</Label>
            <Select value={vm.discipline} onValueChange={vm.selectDiscipline} disabled={vm.status !== 'ready'}>
              <SelectTrigger id="discipline-select" className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {vm.disciplines.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </header>

        {vm.status === 'loading' && (
          <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading progress data">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
            <Skeleton className="h-[440px]" />
          </div>
        )}

        {vm.status === 'error' && (
          <Alert variant="error">
            <AlertDescription>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>Couldn’t load progress data: {vm.error}</span>
                <Button variant="outline" size="sm" onClick={vm.retry}>
                  Try again
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {vm.status === 'empty' && (
          <Card>
            <CardContent>
              <EmptyState type="no-results">
                <EmptyStateTitle>No progress records yet</EmptyStateTitle>
                <EmptyStateDescription>
                  Load records into the ProgressRecord view in the inst_project_progress space to see the S-curve.
                </EmptyStateDescription>
              </EmptyState>
            </CardContent>
          </Card>
        )}

        {vm.status === 'ready' && (
          <>
            <KpiRow summary={vm.summary} />
            <Card>
              <CardHeader>
                <CardTitle as="h2">{vm.discipline} S-curve</CardTitle>
                <CardDescription>Hover over the chart to see weekly values.</CardDescription>
              </CardHeader>
              <CardContent>
                <SCurveChart points={vm.points} statusDate={vm.summary.statusDate} title={`${vm.discipline} S-curve`} />
              </CardContent>
            </Card>
          </>
        )}
      </section>
    </main>
  );
}
