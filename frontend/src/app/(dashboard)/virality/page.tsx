'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Post } from '@/types';
import { ViralityBadge } from '@/components/virality-badge';
import { PostCard } from '@/components/post-card';

type Tab = 'leaderboard' | 'trending';

const GRADIENT_COLORS = [
  'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
  'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
  'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)',
  'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
];

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function MetricPill({ value, label }: { value: number; label: string }) {
  const fmt = value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value);
  return (
    <span
      style={{
        fontSize: 11,
        color: '#71717a',
        background: 'rgba(39,39,42,0.6)',
        borderRadius: 4,
        padding: '2px 6px',
      }}
    >
      {fmt} {label}
    </span>
  );
}

function LeaderboardRow({ post, rank }: { post: Post; rank: number }) {
  const gradient = GRADIENT_COLORS[hashString(post.id) % GRADIENT_COLORS.length];
  const avatarGradient = GRADIENT_COLORS[hashString(post.accountId) % GRADIENT_COLORS.length];
  const score = post.latestMetrics?.viralityScore ?? 0;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: '12px 16px',
        borderBottom: '1px solid #1c1c1f',
        transition: 'background 0.1s ease',
      }}
    >
      {/* Rank */}
      <div
        style={{
          width: 28,
          flexShrink: 0,
          textAlign: 'center',
          fontSize: rank <= 3 ? 15 : 13,
          fontWeight: 700,
          color: rank === 1 ? '#fbbf24' : rank === 2 ? '#94a3b8' : rank === 3 ? '#cd7c2a' : '#52525b',
        }}
      >
        {rank}
      </div>

      {/* Thumbnail */}
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 6,
          flexShrink: 0,
          background: gradient,
          overflow: 'hidden',
        }}
      >
        {post.thumbnailUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.thumbnailUrl}
            alt=""
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        )}
      </div>

      {/* Account + Caption */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
          <div
            style={{
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: avatarGradient,
              flexShrink: 0,
            }}
          />
          <span style={{ fontSize: 12, fontWeight: 600, color: '#e4e4e7' }}>
            @{post.account.username}
          </span>
          <span
            style={{
              fontSize: 10,
              color: '#71717a',
              background: 'rgba(113,113,122,0.12)',
              border: '1px solid rgba(113,113,122,0.2)',
              borderRadius: 3,
              padding: '1px 5px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            {post.mediaType}
          </span>
        </div>
        {post.caption && (
          <p
            style={{
              margin: 0,
              fontSize: 11,
              color: '#71717a',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
            }}
          >
            {post.caption}
          </p>
        )}
      </div>

      {/* Metrics */}
      {post.latestMetrics && (
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <MetricPill value={post.latestMetrics.likes} label="likes" />
          <MetricPill value={post.latestMetrics.comments} label="cmts" />
          <MetricPill value={post.latestMetrics.reach} label="reach" />
        </div>
      )}

      {/* Score */}
      <div style={{ flexShrink: 0 }}>
        <ViralityBadge score={score} size="sm" />
      </div>
    </div>
  );
}

export default function ViralityPage() {
  const [tab, setTab] = useState<Tab>('leaderboard');
  const [leaderboard, setLeaderboard] = useState<Post[]>([]);
  const [trending, setTrending] = useState<Post[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  const [loadingTrending, setLoadingTrending] = useState(false);
  const [filterMediaType, setFilterMediaType] = useState('');

  useEffect(() => {
    setLoadingLeaderboard(true);
    api
      .getLeaderboard({ limit: 50 })
      .then((res) => setLeaderboard(res.data))
      .catch(() => {})
      .finally(() => setLoadingLeaderboard(false));
  }, []);

  useEffect(() => {
    if (tab === 'trending' && trending.length === 0) {
      setLoadingTrending(true);
      api
        .getTrending({ limit: 30 })
        .then(setTrending)
        .catch(() => {})
        .finally(() => setLoadingTrending(false));
    }
  }, [tab, trending.length]);

  const filteredLeaderboard = filterMediaType
    ? leaderboard.filter((p) => p.mediaType === filterMediaType)
    : leaderboard;

  return (
    <div style={{ padding: '28px 32px', maxWidth: 960, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1
          style={{
            fontSize: 22,
            fontWeight: 700,
            color: '#f4f4f5',
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Virality
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: '#52525b' }}>
          Track your best-performing and fastest-growing content
        </p>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: 'flex',
          gap: 2,
          marginBottom: 24,
          background: '#111113',
          border: '1px solid #27272a',
          borderRadius: 8,
          padding: 3,
          width: 'fit-content',
        }}
      >
        {(['leaderboard', 'trending'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '6px 18px',
              borderRadius: 6,
              fontSize: 13,
              fontWeight: tab === t ? 600 : 400,
              color: tab === t ? '#f4f4f5' : '#71717a',
              background: tab === t ? '#1c1c1f' : 'transparent',
              border: 'none',
              cursor: 'pointer',
              transition: 'all 0.12s ease',
              textTransform: 'capitalize',
            }}
          >
            {t === 'leaderboard' ? 'Leaderboard' : 'Trending Now'}
          </button>
        ))}
      </div>

      {/* Leaderboard tab */}
      {tab === 'leaderboard' && (
        <>
          {/* Filters */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            {[
              { value: '', label: 'All Types' },
              { value: 'reel', label: 'Reels' },
              { value: 'carousel', label: 'Carousels' },
              { value: 'image', label: 'Images' },
            ].map((opt) => (
              <button
                key={opt.value}
                onClick={() => setFilterMediaType(opt.value)}
                style={{
                  padding: '4px 12px',
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: filterMediaType === opt.value ? 600 : 400,
                  color: filterMediaType === opt.value ? '#e4e4e7' : '#71717a',
                  background:
                    filterMediaType === opt.value ? 'rgba(99,102,241,0.15)' : 'transparent',
                  border:
                    filterMediaType === opt.value
                      ? '1px solid rgba(99,102,241,0.3)'
                      : '1px solid #3f3f46',
                  cursor: 'pointer',
                  transition: 'all 0.12s ease',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Table */}
          <div
            style={{
              background: '#0f0f11',
              border: '1px solid #27272a',
              borderRadius: 10,
              overflow: 'hidden',
            }}
          >
            {/* Table header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: '10px 16px',
                borderBottom: '1px solid #27272a',
                background: '#111113',
              }}
            >
              <div style={{ width: 28, fontSize: 10, color: '#52525b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>#</div>
              <div style={{ width: 44 }} />
              <div style={{ flex: 1, fontSize: 10, color: '#52525b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Post</div>
              <div style={{ fontSize: 10, color: '#52525b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Metrics</div>
              <div style={{ width: 70, textAlign: 'right', fontSize: 10, color: '#52525b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Score</div>
            </div>

            {loadingLeaderboard ? (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: '#52525b', fontSize: 13 }}>
                Loading...
              </div>
            ) : filteredLeaderboard.length === 0 ? (
              <div style={{ padding: '60px 20px', textAlign: 'center', color: '#52525b', fontSize: 13 }}>
                No data yet
              </div>
            ) : (
              filteredLeaderboard.map((post, i) => (
                <LeaderboardRow key={post.id} post={post} rank={i + 1} />
              ))
            )}
          </div>
        </>
      )}

      {/* Trending tab */}
      {tab === 'trending' && (
        <>
          <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 13, color: '#52525b', margin: 0 }}>
              Posts with the highest momentum — rapidly accelerating virality scores
            </p>
          </div>

          {loadingTrending ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  style={{
                    height: 100,
                    borderRadius: 10,
                    background: '#111113',
                    border: '1px solid #27272a',
                    opacity: 1 - i * 0.15,
                  }}
                />
              ))}
            </div>
          ) : trending.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#52525b' }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>—</div>
              <div style={{ fontSize: 14 }}>No trending posts yet</div>
              <div style={{ fontSize: 12, marginTop: 4 }}>
                Posts need multiple metric snapshots to calculate momentum
              </div>
            </div>
          ) : (
            <div>
              {/* Highlight first trending post */}
              {trending.slice(0, 1).map((post) => (
                <div
                  key={post.id}
                  style={{
                    marginBottom: 16,
                    padding: '16px',
                    background: 'rgba(99,102,241,0.06)',
                    border: '1px solid rgba(99,102,241,0.2)',
                    borderRadius: 10,
                  }}
                >
                  <div style={{ marginBottom: 10 }}>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: '#818cf8',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                      }}
                    >
                      Top Trending
                    </span>
                  </div>
                  <PostCard post={post} />
                </div>
              ))}

              {/* Rest of trending */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {trending.slice(1).map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
