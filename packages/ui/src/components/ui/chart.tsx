'use client';

import * as React from 'react';
import {
  Area,
  AreaChart as RechartsAreaChart,
  Bar,
  BarChart as RechartsBarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart as RechartsLineChart,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '../../lib/utils';

// Color palette for charts
const CHART_COLORS = [
  'hsl(262, 83%, 58%)', // primary violet
  'hsl(210, 100%, 50%)', // blue
  'hsl(142, 76%, 36%)', // green
  'hsl(45, 93%, 47%)', // yellow
  'hsl(0, 84%, 60%)', // red
  'hsl(280, 87%, 65%)', // purple
  'hsl(199, 89%, 48%)', // cyan
  'hsl(24, 95%, 53%)', // orange
];

interface ChartContainerProps {
  children: React.ReactNode;
  className?: string;
  height?: number;
}

export function ChartContainer({ children, className, height = 300 }: ChartContainerProps) {
  return (
    <div className={cn('w-full', className)}>
      <ResponsiveContainer width="100%" height={height as number}>
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  );
}

// Custom tooltip
interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    name: string;
    value: number;
    color: string;
    dataKey: string;
  }>;
  label?: string;
  formatter?: (value: number, name: string) => string;
  labelFormatter?: (label: string) => string;
}

export function ChartTooltip({
  active,
  payload,
  label,
  formatter,
  labelFormatter,
}: ChartTooltipProps) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-md border bg-background px-3 py-2 shadow-md">
      <p className="mb-1 text-sm font-medium text-foreground">
        {labelFormatter ? labelFormatter(label || '') : label}
      </p>
      {payload.map((entry, index) => (
        <p key={index} className="text-sm" style={{ color: entry.color }}>
          {entry.name}:{' '}
          <span className="font-medium">
            {formatter ? formatter(entry.value, entry.name) : entry.value}
          </span>
        </p>
      ))}
    </div>
  );
}

// Area Chart
interface AreaChartProps {
  data: Record<string, unknown>[];
  xAxisKey: string;
  areas: Array<{
    dataKey: string;
    name?: string;
    color?: string;
    fillOpacity?: number;
    stackId?: string;
  }>;
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  className?: string;
  formatter?: (value: number, name: string) => string;
  labelFormatter?: (label: string) => string;
}

export function AreaChart({
  data,
  xAxisKey,
  areas,
  height = 300,
  showGrid = true,
  showLegend = false,
  className,
  formatter,
  labelFormatter,
}: AreaChartProps) {
  return (
    <ChartContainer height={height} className={className}>
      <RechartsAreaChart data={data}>
        {showGrid && <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />}
        <XAxis
          dataKey={xAxisKey}
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          className="text-muted-foreground"
        />
        <YAxis
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          className="text-muted-foreground"
        />
        <Tooltip content={<ChartTooltip formatter={formatter} labelFormatter={labelFormatter} />} />
        {showLegend && <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />}
        {areas.map((area, index) => (
          <Area
            key={area.dataKey}
            type="monotone"
            dataKey={area.dataKey}
            name={area.name || area.dataKey}
            stroke={area.color || CHART_COLORS[index % CHART_COLORS.length]}
            fill={area.color || CHART_COLORS[index % CHART_COLORS.length]}
            fillOpacity={area.fillOpacity ?? 0.2}
            stackId={area.stackId}
          />
        ))}
      </RechartsAreaChart>
    </ChartContainer>
  );
}

// Line Chart
interface LineChartProps {
  data: Record<string, unknown>[];
  xAxisKey: string;
  lines: Array<{
    dataKey: string;
    name?: string;
    color?: string;
    strokeWidth?: number;
    dot?: boolean;
  }>;
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  className?: string;
  formatter?: (value: number, name: string) => string;
  labelFormatter?: (label: string) => string;
}

export function LineChart({
  data,
  xAxisKey,
  lines,
  height = 300,
  showGrid = true,
  showLegend = false,
  className,
  formatter,
  labelFormatter,
}: LineChartProps) {
  return (
    <ChartContainer height={height} className={className}>
      <RechartsLineChart data={data}>
        {showGrid && <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />}
        <XAxis
          dataKey={xAxisKey}
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          className="text-muted-foreground"
        />
        <YAxis
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          className="text-muted-foreground"
        />
        <Tooltip content={<ChartTooltip formatter={formatter} labelFormatter={labelFormatter} />} />
        {showLegend && <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />}
        {lines.map((line, index) => (
          <Line
            key={line.dataKey}
            type="monotone"
            dataKey={line.dataKey}
            name={line.name || line.dataKey}
            stroke={line.color || CHART_COLORS[index % CHART_COLORS.length]}
            strokeWidth={line.strokeWidth ?? 2}
            dot={line.dot ?? false}
          />
        ))}
      </RechartsLineChart>
    </ChartContainer>
  );
}

// Bar Chart
interface BarChartProps {
  data: Record<string, unknown>[];
  xAxisKey: string;
  bars: Array<{
    dataKey: string;
    name?: string;
    color?: string;
    stackId?: string;
    radius?: number | [number, number, number, number];
  }>;
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  layout?: 'horizontal' | 'vertical';
  className?: string;
  formatter?: (value: number, name: string) => string;
  labelFormatter?: (label: string) => string;
}

export function BarChart({
  data,
  xAxisKey,
  bars,
  height = 300,
  showGrid = true,
  showLegend = false,
  layout = 'horizontal',
  className,
  formatter,
  labelFormatter,
}: BarChartProps) {
  return (
    <ChartContainer height={height} className={className}>
      <RechartsBarChart data={data} layout={layout}>
        {showGrid && <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />}
        {layout === 'horizontal' ? (
          <>
            <XAxis
              dataKey={xAxisKey}
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              className="text-muted-foreground"
            />
            <YAxis
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              className="text-muted-foreground"
            />
          </>
        ) : (
          <>
            <XAxis
              type="number"
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              className="text-muted-foreground"
            />
            <YAxis
              dataKey={xAxisKey}
              type="category"
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              className="text-muted-foreground"
            />
          </>
        )}
        <Tooltip content={<ChartTooltip formatter={formatter} labelFormatter={labelFormatter} />} />
        {showLegend && <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />}
        {bars.map((bar, index) => (
          <Bar
            key={bar.dataKey}
            dataKey={bar.dataKey}
            name={bar.name || bar.dataKey}
            fill={bar.color || CHART_COLORS[index % CHART_COLORS.length]}
            stackId={bar.stackId}
            radius={bar.radius ?? 4}
          />
        ))}
      </RechartsBarChart>
    </ChartContainer>
  );
}

// Pie Chart
interface PieChartProps {
  data: Array<{
    name: string;
    value: number;
    color?: string;
  }>;
  height?: number;
  innerRadius?: number;
  outerRadius?: number;
  showLegend?: boolean;
  showLabel?: boolean;
  className?: string;
  formatter?: (value: number) => string;
}

export function PieChart({
  data,
  height = 300,
  innerRadius = 0,
  outerRadius = 80,
  showLegend = true,
  showLabel = false,
  className,
  formatter,
}: PieChartProps) {
  return (
    <ChartContainer height={height} className={className}>
      <RechartsPieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={innerRadius}
          outerRadius={outerRadius}
          dataKey="value"
          stroke="none"
          label={
            showLabel
              ? ({ name, percent }) => `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`
              : undefined
          }
          labelLine={showLabel}
        >
          {data.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={entry.color || CHART_COLORS[index % CHART_COLORS.length]}
            />
          ))}
        </Pie>
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const data = payload[0];
            return (
              <div className="rounded-md border bg-background px-3 py-2 shadow-md">
                <p className="text-sm font-medium">{data.name}</p>
                <p className="text-sm text-muted-foreground">
                  {formatter ? formatter(data.value as number) : data.value}
                </p>
              </div>
            );
          }}
        />
        {showLegend && <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />}
      </RechartsPieChart>
    </ChartContainer>
  );
}

// Donut Chart (Pie with inner radius)
export function DonutChart(props: Omit<PieChartProps, 'innerRadius'>) {
  // Calculate inner radius as ~55% of outer radius for a nice donut thickness
  const innerRadius = props.outerRadius ? Math.round(props.outerRadius * 0.55) : 44;
  return <PieChart {...props} innerRadius={innerRadius} />;
}

export { CHART_COLORS };
