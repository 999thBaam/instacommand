'use client';

import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  format,
  addMonths,
  subMonths,
} from 'date-fns';
import type { ScheduledPost } from '@/types';

interface CalendarViewProps {
  posts: ScheduledPost[];
  currentMonth: Date;
  onMonthChange: (date: Date) => void;
}

const STATUS_COLORS: Record<string, string> = {
  pending: '#6366f1',
  published: '#4ade80',
  failed: '#f87171',
};

const DAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({ posts, currentMonth, onMonthChange }: CalendarViewProps) {
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calStart = startOfWeek(monthStart);
  const calEnd = endOfWeek(monthEnd);
  const days = eachDayOfInterval({ start: calStart, end: calEnd });

  // Build a map of date string -> posts[]
  const postsByDate: Record<string, ScheduledPost[]> = {};
  for (const post of posts) {
    const dateKey = format(new Date(post.scheduledFor), 'yyyy-MM-dd');
    if (!postsByDate[dateKey]) postsByDate[dateKey] = [];
    postsByDate[dateKey].push(post);
  }

  const today = new Date();

  return (
    <div
      style={{
        backgroundColor: '#111113',
        border: '1px solid #27272a',
        borderRadius: 12,
        overflow: 'hidden',
      }}
    >
      {/* Header: month navigation */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 16px',
          borderBottom: '1px solid #27272a',
        }}
      >
        <button
          onClick={() => onMonthChange(subMonths(currentMonth, 1))}
          style={{
            background: 'transparent',
            border: '1px solid #3f3f46',
            borderRadius: 6,
            padding: '4px 10px',
            color: '#a1a1aa',
            cursor: 'pointer',
            fontSize: 13,
            transition: 'all 0.12s ease',
          }}
        >
          ‹
        </button>
        <span
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: '#f4f4f5',
            letterSpacing: '-0.01em',
          }}
        >
          {format(currentMonth, 'MMMM yyyy')}
        </span>
        <button
          onClick={() => onMonthChange(addMonths(currentMonth, 1))}
          style={{
            background: 'transparent',
            border: '1px solid #3f3f46',
            borderRadius: 6,
            padding: '4px 10px',
            color: '#a1a1aa',
            cursor: 'pointer',
            fontSize: 13,
            transition: 'all 0.12s ease',
          }}
        >
          ›
        </button>
      </div>

      {/* Day headers */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          borderBottom: '1px solid #1f1f23',
        }}
      >
        {DAY_HEADERS.map((h) => (
          <div
            key={h}
            style={{
              padding: '8px 0',
              textAlign: 'center',
              fontSize: 10,
              fontWeight: 600,
              color: '#52525b',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            {h}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
        }}
      >
        {days.map((day, idx) => {
          const dateKey = format(day, 'yyyy-MM-dd');
          const dayPosts = postsByDate[dateKey] ?? [];
          const isCurrentMonth = isSameMonth(day, currentMonth);
          const isToday = isSameDay(day, today);
          const isLastRow = idx >= days.length - 7;

          return (
            <div
              key={dateKey}
              style={{
                minHeight: 72,
                padding: '6px',
                borderRight: (idx + 1) % 7 === 0 ? 'none' : '1px solid #1f1f23',
                borderBottom: isLastRow ? 'none' : '1px solid #1f1f23',
                backgroundColor: isToday ? 'rgba(99,102,241,0.06)' : 'transparent',
              }}
            >
              {/* Day number */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  fontSize: 12,
                  fontWeight: isToday ? 700 : 400,
                  color: isToday
                    ? '#fff'
                    : isCurrentMonth
                    ? '#e4e4e7'
                    : '#3f3f46',
                  backgroundColor: isToday ? '#6366f1' : 'transparent',
                  marginBottom: 4,
                }}
              >
                {format(day, 'd')}
              </div>

              {/* Post dots */}
              {dayPosts.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                  {dayPosts.slice(0, 6).map((post) => (
                    <div
                      key={post.id}
                      title={`@${post.account?.username ?? ''}: ${post.caption?.slice(0, 40) ?? ''}`}
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        backgroundColor: STATUS_COLORS[post.status] ?? '#71717a',
                        flexShrink: 0,
                      }}
                    />
                  ))}
                  {dayPosts.length > 6 && (
                    <span style={{ fontSize: 9, color: '#71717a', lineHeight: '7px' }}>
                      +{dayPosts.length - 6}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
