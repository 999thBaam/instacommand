'use client';

import { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface GrowthChartProps {
  data: { date: string; followerCount: number }[];
  onPeriodChange?: (days: number) => void;
  period?: number;
}

const PERIODS = [
  { label: '7d', days: 7 },
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
];

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatFollowers(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

export function GrowthChart({ data, onPeriodChange, period = 30 }: GrowthChartProps) {
  const [activePeriod, setActivePeriod] = useState(period);

  function handlePeriodClick(days: number) {
    setActivePeriod(days);
    onPeriodChange?.(days);
  }

  const formatted = data.map((d) => ({ ...d, dateLabel: formatDate(d.date) }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Period selector */}
      <div style={{ display: 'flex', gap: 4 }}>
        {PERIODS.map(({ label, days }) => (
          <button
            key={days}
            onClick={() => handlePeriodClick(days)}
            style={{
              padding: '3px 10px',
              borderRadius: 6,
              fontSize: 12,
              fontWeight: 500,
              border: '1px solid',
              cursor: 'pointer',
              transition: 'all 0.12s ease',
              backgroundColor: activePeriod === days ? '#3b82f6' : 'transparent',
              borderColor: activePeriod === days ? '#3b82f6' : '#3f3f46',
              color: activePeriod === days ? '#fff' : '#71717a',
            }}
          >
            {label}
          </button>
        ))}
      </div>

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
              tickFormatter={formatFollowers}
              width={48}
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
              formatter={(value) => [formatFollowers(Number(value ?? 0)), 'Followers']}
            />
            <Line
              type="monotone"
              dataKey="followerCount"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: '#3b82f6', stroke: '#18181b', strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
