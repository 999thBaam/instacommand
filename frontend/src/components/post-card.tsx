'use client';

import { formatDistanceToNow } from 'date-fns';
import type { Post } from '@/types';
import { ViralityBadge } from './virality-badge';

interface PostCardProps {
  post: Post;
}

const MEDIA_TYPE_LABEL: Record<string, string> = {
  reel: 'Reel',
  carousel: 'Carousel',
  image: 'Image',
};

const GRADIENT_COLORS = [
  'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
  'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
  'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)',
];

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function StatItem({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: '#e4e4e7' }}>
        {value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value}
      </span>
      <span style={{ fontSize: 10, color: '#71717a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </span>
    </div>
  );
}

export function PostCard({ post }: PostCardProps) {
  const { account, latestMetrics, caption, thumbnailUrl, publishedAt, mediaType } = post;
  const score = latestMetrics?.viralityScore ?? 0;
  const gradient = GRADIENT_COLORS[hashString(post.id) % GRADIENT_COLORS.length];
  const avatarGradient = GRADIENT_COLORS[hashString(account.username) % GRADIENT_COLORS.length];

  const timeAgo = (() => {
    try {
      return formatDistanceToNow(new Date(publishedAt), { addSuffix: true });
    } catch {
      return '';
    }
  })();

  return (
    <div
      style={{
        backgroundColor: '#111113',
        border: '1px solid #27272a',
        borderRadius: 10,
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 14,
      }}
    >
      {/* Thumbnail */}
      <div
        style={{
          width: 72,
          height: 72,
          borderRadius: 8,
          flexShrink: 0,
          overflow: 'hidden',
          background: gradient,
        }}
      >
        {thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbnailUrl}
            alt="post thumbnail"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : null}
      </div>

      {/* Body */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {/* Header row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {/* Avatar */}
          <div
            style={{
              width: 22,
              height: 22,
              borderRadius: '50%',
              background: avatarGradient,
              flexShrink: 0,
            }}
          />
          <span style={{ fontSize: 13, fontWeight: 600, color: '#e4e4e7' }}>
            @{account.username}
          </span>
          {/* Media type badge */}
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: '#a1a1aa',
              background: 'rgba(113,113,122,0.15)',
              border: '1px solid rgba(113,113,122,0.25)',
              borderRadius: 4,
              padding: '1px 6px',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            {MEDIA_TYPE_LABEL[mediaType] ?? mediaType}
          </span>
          {timeAgo && (
            <span style={{ fontSize: 11, color: '#52525b', marginLeft: 'auto' }}>{timeAgo}</span>
          )}
        </div>

        {/* Caption */}
        {caption && (
          <p
            style={{
              fontSize: 12,
              color: '#71717a',
              margin: 0,
              overflow: 'hidden',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              lineHeight: 1.5,
            }}
          >
            {caption}
          </p>
        )}

        {/* Metrics row */}
        {latestMetrics && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 2 }}>
            <StatItem label="Likes" value={latestMetrics.likes} />
            <StatItem label="Comments" value={latestMetrics.comments} />
            <StatItem label="Shares" value={latestMetrics.shares} />
            <StatItem label="Saves" value={latestMetrics.saves} />
            <StatItem label="Reach" value={latestMetrics.reach} />

            {/* Acceleration indicator */}
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
              <span style={{ color: score > 50 ? '#4ade80' : '#f87171', fontWeight: 700 }}>
                {score > 50 ? '↑' : '↓'}
              </span>
              <span style={{ color: '#52525b' }}>{latestMetrics.engagementRate.toFixed(1)}%</span>
            </div>
          </div>
        )}
      </div>

      {/* Virality badge */}
      <div style={{ flexShrink: 0, paddingTop: 2 }}>
        <ViralityBadge score={score} />
      </div>
    </div>
  );
}
