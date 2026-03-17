'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { api } from '@/lib/api';
import type { ScheduledPost, InstagramAccount } from '@/types';
import { CalendarView } from '@/components/calendar-view';
import { CreatePostDialog } from '@/components/create-post-dialog';

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pending: { bg: 'rgba(99,102,241,0.15)', text: '#818cf8' },
  published: { bg: 'rgba(74,222,128,0.12)', text: '#4ade80' },
  failed: { bg: 'rgba(248,113,113,0.12)', text: '#f87171' },
};

function formatScheduledTime(iso: string) {
  const d = new Date(iso);
  return format(d, 'MMM d, yyyy · h:mm a');
}

export default function SchedulerPage() {
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [accounts, setAccounts] = useState<InstagramAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showDialog, setShowDialog] = useState(false);

  async function load() {
    try {
      const [scheduledRes, accountsRes] = await Promise.all([
        api.getScheduled({ limit: 200 }),
        api.getAccounts(),
      ]);
      setPosts(scheduledRes.data);
      setAccounts(accountsRes);
    } catch {
      // silently fail when backend is offline
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const upcoming = [...posts]
    .filter((p) => new Date(p.scheduledFor) >= new Date())
    .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime());

  return (
    <div style={{ padding: '28px 32px', maxWidth: 900, margin: '0 auto' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 28,
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: '#f4f4f5',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Scheduler
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#52525b' }}>
            Plan and schedule your Instagram posts
          </p>
        </div>
        <button
          onClick={() => setShowDialog(true)}
          style={{
            padding: '8px 16px',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 600,
            backgroundColor: '#6366f1',
            border: 'none',
            color: '#fff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            transition: 'background-color 0.12s ease',
          }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.backgroundColor = '#4f46e5')}
          onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.backgroundColor = '#6366f1')}
        >
          + New Post
        </button>
      </div>

      {/* Calendar */}
      {loading ? (
        <div
          style={{
            height: 360,
            borderRadius: 12,
            background: '#111113',
            border: '1px solid #27272a',
          }}
        />
      ) : (
        <CalendarView
          posts={posts}
          currentMonth={currentMonth}
          onMonthChange={setCurrentMonth}
        />
      )}

      {/* Legend */}
      <div
        style={{
          display: 'flex',
          gap: 16,
          marginTop: 12,
          marginBottom: 28,
        }}
      >
        {[
          { status: 'pending', label: 'Pending' },
          { status: 'published', label: 'Published' },
          { status: 'failed', label: 'Failed' },
        ].map(({ status, label }) => (
          <div key={status} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: STATUS_COLORS[status]?.text ?? '#71717a',
              }}
            />
            <span style={{ fontSize: 11, color: '#71717a' }}>{label}</span>
          </div>
        ))}
      </div>

      {/* Upcoming posts */}
      <div>
        <h2
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: '#a1a1aa',
            letterSpacing: '0.07em',
            margin: '0 0 14px',
            textTransform: 'uppercase',
          } as React.CSSProperties}
        >
          Upcoming Posts
        </h2>

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                style={{
                  height: 72,
                  borderRadius: 10,
                  background: '#111113',
                  border: '1px solid #27272a',
                  opacity: 1 - i * 0.15,
                }}
              />
            ))}
          </div>
        ) : upcoming.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '40px 20px',
              color: '#52525b',
              border: '1px solid #27272a',
              borderRadius: 12,
            }}
          >
            <div style={{ fontSize: 24, marginBottom: 8 }}>—</div>
            <div style={{ fontSize: 13 }}>No upcoming scheduled posts</div>
            <div style={{ fontSize: 12, marginTop: 4 }}>
              Click &ldquo;New Post&rdquo; to schedule your first post
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {upcoming.map((post) => {
              const statusStyle = STATUS_COLORS[post.status] ?? {
                bg: 'rgba(113,113,122,0.1)',
                text: '#71717a',
              };
              return (
                <div
                  key={post.id}
                  style={{
                    backgroundColor: '#111113',
                    border: '1px solid #27272a',
                    borderRadius: 10,
                    padding: '14px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                  }}
                >
                  {/* Thumbnail placeholder */}
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 8,
                      backgroundColor: '#1a1a1f',
                      border: '1px solid #27272a',
                      flexShrink: 0,
                      overflow: 'hidden',
                    }}
                  >
                    {post.mediaUrls?.[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={post.mediaUrls[0]}
                        alt=""
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    )}
                  </div>

                  {/* Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#e4e4e7' }}>
                        @{post.account?.username ?? 'Unknown'}
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 600,
                          color: '#a1a1aa',
                          background: '#1f1f23',
                          border: '1px solid #3f3f46',
                          borderRadius: 4,
                          padding: '1px 6px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                        }}
                      >
                        {post.mediaType}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: '#71717a',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        maxWidth: '100%',
                      }}
                    >
                      {post.caption || <em style={{ color: '#3f3f46' }}>No caption</em>}
                    </div>
                  </div>

                  {/* Scheduled time */}
                  <div
                    style={{
                      flexShrink: 0,
                      textAlign: 'right',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-end',
                      gap: 4,
                    }}
                  >
                    <span style={{ fontSize: 11, color: '#71717a' }}>
                      {formatScheduledTime(post.scheduledFor)}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        padding: '2px 7px',
                        borderRadius: 20,
                        textTransform: 'capitalize',
                        backgroundColor: statusStyle.bg,
                        color: statusStyle.text,
                      }}
                    >
                      {post.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create post dialog */}
      {showDialog && (
        <CreatePostDialog
          accounts={accounts}
          onClose={() => setShowDialog(false)}
          onCreated={() => {
            load();
          }}
        />
      )}
    </div>
  );
}
