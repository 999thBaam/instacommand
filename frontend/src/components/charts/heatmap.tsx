'use client';

interface HeatmapProps {
  data: { hour: number; day: number; avgEngagement: number }[];
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOUR_LABELS = Array.from({ length: 24 }, (_, i) => {
  if (i === 0) return '12a';
  if (i === 12) return '12p';
  if (i < 12) return `${i}a`;
  return `${i - 12}p`;
});

function getColor(value: number, max: number): string {
  if (max === 0 || value === 0) return '#18181b';
  const intensity = value / max;
  // From very dark to bright green
  const r = Math.round(24 - intensity * 24);
  const g = Math.round(24 + intensity * (163 - 24));
  const b = Math.round(27 - intensity * 27);
  return `rgb(${r},${g},${b})`;
}

export function Heatmap({ data }: HeatmapProps) {
  const max = Math.max(...data.map((d) => d.avgEngagement), 0);

  // Build a lookup: day -> hour -> value
  const grid: Record<number, Record<number, number>> = {};
  for (let day = 0; day < 7; day++) {
    grid[day] = {};
    for (let hour = 0; hour < 24; hour++) {
      grid[day][hour] = 0;
    }
  }
  for (const item of data) {
    if (grid[item.day]) {
      grid[item.day][item.hour] = item.avgEngagement;
    }
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ minWidth: 560 }}>
        {/* Hour labels */}
        <div style={{ display: 'flex', marginLeft: 36, marginBottom: 4 }}>
          {HOUR_LABELS.map((label, h) => (
            <div
              key={h}
              style={{
                flex: 1,
                fontSize: 9,
                color: h % 3 === 0 ? '#71717a' : 'transparent',
                textAlign: 'center',
                userSelect: 'none',
              }}
            >
              {h % 3 === 0 ? label : ''}
            </div>
          ))}
        </div>

        {/* Grid rows */}
        {DAY_LABELS.map((day, dayIdx) => (
          <div
            key={day}
            style={{ display: 'flex', alignItems: 'center', marginBottom: 2 }}
          >
            {/* Day label */}
            <div
              style={{
                width: 32,
                fontSize: 10,
                color: '#71717a',
                flexShrink: 0,
                textAlign: 'right',
                paddingRight: 6,
                userSelect: 'none',
              }}
            >
              {day}
            </div>

            {/* Hour cells */}
            {Array.from({ length: 24 }, (_, hour) => {
              const val = grid[dayIdx]?.[hour] ?? 0;
              const color = getColor(val, max);
              const pct = max > 0 ? (val / max) * 100 : 0;
              return (
                <div
                  key={hour}
                  title={`${day} ${HOUR_LABELS[hour]}: ${val.toFixed(2)}% avg engagement`}
                  style={{
                    flex: 1,
                    height: 16,
                    borderRadius: 2,
                    backgroundColor: color,
                    margin: '0 1px',
                    cursor: 'default',
                    opacity: val === 0 ? 0.4 : 0.6 + pct * 0.004,
                    transition: 'opacity 0.1s ease',
                  }}
                />
              );
            })}
          </div>
        ))}

        {/* Legend */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginTop: 10,
            marginLeft: 36,
          }}
        >
          <span style={{ fontSize: 10, color: '#52525b' }}>Low</span>
          {[0, 0.2, 0.4, 0.6, 0.8, 1.0].map((intensity) => (
            <div
              key={intensity}
              style={{
                width: 14,
                height: 14,
                borderRadius: 2,
                backgroundColor: getColor(intensity * max, max),
                opacity: 0.8,
              }}
            />
          ))}
          <span style={{ fontSize: 10, color: '#52525b' }}>High</span>
        </div>
      </div>
    </div>
  );
}
