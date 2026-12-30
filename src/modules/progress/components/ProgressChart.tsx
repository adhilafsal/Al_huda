import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface ProgressBarChartProps {
  data: Array<{ label: string; ayahs: number; sessions?: number }>;
  height?: number;
  barColor?: string;
}

export function RecitationBarChart({
  data,
  height = 260,
  barColor = '#0e4a38',
}: ProgressBarChartProps) {
  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-ink-muted bg-surface-inset/60 rounded-[12px] border border-dashed border-border"
        style={{ height }}
      >
        No recitation data in this date range yet.
      </div>
    );
  }

  return (
    <div style={{ height }} className="w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e3ddd0" vertical={false} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6c7972', fontSize: 11 }}
          />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6c7972', fontSize: 11 }} />
          <Tooltip
            cursor={{ fill: '#f1f5f3' }}
            contentStyle={{
              backgroundColor: '#ffffff',
              borderColor: '#e3ddd0',
              borderRadius: 12,
              boxShadow: '0 6px 20px -6px rgba(14,42,33,0.12)',
              fontSize: 12,
            }}
          />
          <Bar
            dataKey="ayahs"
            name="Ayahs Recited"
            fill={barColor}
            radius={[7, 7, 0, 0]}
            maxBarSize={42}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface CumulativeProgressChartProps {
  data: Array<{ label: string; cumulativeUniqueAyahs: number; completionPercent: number }>;
  height?: number;
}

export function CumulativeProgressChart({
  data,
  height = 260,
}: CumulativeProgressChartProps) {
  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-ink-muted bg-surface-inset/60 rounded-[12px] border border-dashed border-border"
        style={{ height }}
      >
        Record sessions to visualize your cumulative Quran progress curve.
      </div>
    );
  }

  return (
    <div style={{ height }} className="w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
          <defs>
            <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0e4a38" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#0e4a38" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e3ddd0" vertical={false} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6c7972', fontSize: 11 }}
          />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6c7972', fontSize: 11 }} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              borderColor: '#e3ddd0',
              borderRadius: 12,
              boxShadow: '0 6px 20px -6px rgba(14,42,33,0.12)',
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="cumulativeUniqueAyahs"
            name="Unique Ayahs Covered"
            stroke="#0e4a38"
            strokeWidth={2.5}
            fill="url(#emeraldGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
