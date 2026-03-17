'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface ContentTypeChartProps {
  data: { mediaType: string; avgEngagement: number; count: number }[];
}

export function ContentTypeChart({ data }: ContentTypeChartProps) {
  const formatted = data.map((d) => ({
    name: d.mediaType.charAt(0).toUpperCase() + d.mediaType.slice(1),
    mediaType: d.mediaType,
    avgEngagement: Math.round(d.avgEngagement * 100) / 100,
    // avgReach approximated by count * avgEngagement for relative comparison
    count: d.count,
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
          <BarChart
            data={formatted}
            margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
            barCategoryGap="30%"
            barGap={4}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: '#71717a', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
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
                name === 'avgEngagement' ? `${Number(value)}%` : value,
                name === 'avgEngagement' ? 'Avg Engagement' : 'Post Count',
              ]}
            />
            <Legend
              wrapperStyle={{ fontSize: 11, color: '#71717a', paddingTop: 8 }}
              formatter={(value) =>
                value === 'avgEngagement' ? 'Avg Engagement' : 'Post Count'
              }
            />
            <Bar
              dataKey="avgEngagement"
              name="avgEngagement"
              radius={[3, 3, 0, 0]}
              fill="#6366f1"
            />
            <Bar
              dataKey="count"
              name="count"
              radius={[3, 3, 0, 0]}
              fill="#10b981"
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
