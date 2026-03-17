'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface EngagementChartProps {
  data: { date: string; engagementRate: number }[];
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function computeMovingAverage(
  data: { date: string; engagementRate: number }[],
  window = 7
): (number | null)[] {
  return data.map((_, i) => {
    if (i < window - 1) return null;
    const slice = data.slice(i - window + 1, i + 1);
    const avg = slice.reduce((sum, d) => sum + d.engagementRate, 0) / window;
    return Math.round(avg * 100) / 100;
  });
}

export function EngagementChart({ data }: EngagementChartProps) {
  const movingAvg = computeMovingAverage(data);

  const formatted = data.map((d, i) => ({
    dateLabel: formatDate(d.date),
    engagementRate: Math.round(d.engagementRate * 100) / 100,
    movingAvg: movingAvg[i],
  }));

  return (
    <div>
      {data.length === 0 ? (
        <div
          style={{
            height: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#52525b',
            fontSize: 13,
          }}
        >
          No data available
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={formatted} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
            <XAxis
              dataKey="dateLabel"
              tick={{ fill: '#71717a', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fill: '#71717a', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${v}%`}
              width={42}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#18181b',
                border: '1px solid #3f3f46',
                borderRadius: 8,
                fontSize: 12,
                color: '#f4f4f5',
              }}
              labelStyle={{ color: '#a1a1aa' }}
              formatter={(value, name) => [
                `${Number(value)}%`,
                name === 'engagementRate' ? 'Engagement Rate' : '7-day Avg',
              ]}
            />
            <Legend
              wrapperStyle={{ fontSize: 11, color: '#71717a', paddingTop: 8 }}
              formatter={(value) =>
                value === 'engagementRate' ? 'Engagement Rate' : '7-day Moving Avg'
              }
            />
            <Line
              type="monotone"
              dataKey="engagementRate"
              stroke="#6366f1"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: '#6366f1', stroke: '#18181b', strokeWidth: 2 }}
            />
            <Line
              type="monotone"
              dataKey="movingAvg"
              stroke="#6366f1"
              strokeWidth={1.5}
              strokeDasharray="5 3"
              dot={false}
              connectNulls={false}
              activeDot={{ r: 3, fill: '#6366f1', stroke: '#18181b', strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
