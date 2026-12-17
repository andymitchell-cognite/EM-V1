import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@cognite/aura/chart';
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from 'recharts';

import type { SCurvePoint } from '../domain/progress';

import { chartConfig, formatDate, formatPercent, monthTicks } from './chartFormat';

type SCurveChartProps = {
  points: SCurvePoint[];
  statusDate: string | null;
  title: string;
};

export function SCurveChart({ points, statusDate, title }: SCurveChartProps) {
  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto h-[380px] w-full"
      aria-label={`${title}: cumulative plan, forecast and actual percent complete by week`}
    >
      <LineChart data={points} margin={{ top: 16, right: 16, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="date"
          ticks={monthTicks(points)}
          tickFormatter={(value: string) => formatDate(value, 'month')}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
        />
        <YAxis
          domain={[0, 100]}
          ticks={[0, 25, 50, 75, 100]}
          tickFormatter={(value: number) => `${value}%`}
          tickLine={false}
          axisLine={false}
          width={48}
        />
        {statusDate && (
          <ReferenceLine
            x={statusDate}
            stroke="var(--color-muted-foreground)"
            strokeDasharray="3 4"
            label={{ value: 'Status date', position: 'insideTopRight', fill: 'var(--color-muted-foreground)', fontSize: 12 }}
          />
        )}
        <ChartTooltip
          content={
            <ChartTooltipContent
              indicator="line"
              labelFormatter={(_, payload) => {
                const date = payload[0]?.payload?.date;
                return typeof date === 'string' ? `Week of ${formatDate(date)}` : '';
              }}
              valueFormatter={formatPercent}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Line dataKey="plan" type="monotone" stroke="var(--color-plan)" strokeWidth={2} dot={false} />
        <Line
          dataKey="forecast"
          type="monotone"
          stroke="var(--color-forecast)"
          strokeWidth={2}
          strokeDasharray="6 5"
          dot={false}
        />
        <Line dataKey="actual" type="monotone" stroke="var(--color-actual)" strokeWidth={3} dot={false} />
      </LineChart>
    </ChartContainer>
  );
}
