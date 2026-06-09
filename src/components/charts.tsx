"use client";

import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";

export interface Slice {
  name: string;
  value: number;
  color: string;
}

export function Donut({
  data,
  centerTop,
  centerValue,
  centerBottom,
}: {
  data: Slice[];
  centerTop?: string;
  centerValue: React.ReactNode;
  centerBottom?: string;
}) {
  const total = data.reduce((a, b) => a + b.value, 0) || 1;
  return (
    <div className="relative h-60 w-full">
      <ResponsiveContainer>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            innerRadius={72}
            outerRadius={98}
            paddingAngle={2}
            stroke="none"
            startAngle={90}
            endAngle={-270}
          >
            {data.map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(v: number, n: string) => [
              `${v} ยูนิต (${Math.round((v / total) * 100)}%)`,
              n,
            ]}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className="text-center">
          {centerTop && <div className="text-xs text-gray-400">{centerTop}</div>}
          <div className="text-3xl font-bold text-gray-800">{centerValue}</div>
          {centerBottom && <div className="text-xs text-gray-400">{centerBottom}</div>}
        </div>
      </div>
    </div>
  );
}

export interface BarSeries {
  key: string;
  name: string;
  color: string;
}

export function GroupedBars({
  data,
  series,
  height = 240,
  stacked = false,
}: {
  data: Record<string, number | string>[];
  series: BarSeries[];
  height?: number;
  stacked?: boolean;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f3" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip cursor={{ fill: "rgba(241,85,108,0.06)" }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.name}
              fill={s.color}
              radius={stacked ? 0 : [4, 4, 0, 0]}
              stackId={stacked ? "a" : undefined}
              maxBarSize={34}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MiniLegend({ items }: { items: Slice[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {items.map((i) => (
        <span key={i.name} className="flex items-center gap-1.5 text-xs text-gray-500">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: i.color }} />
          {i.name}
        </span>
      ))}
    </div>
  );
}
