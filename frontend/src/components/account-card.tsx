'use client';

import type { InstagramAccount } from '@/types';

interface AccountCardProps {
  account: InstagramAccount;
}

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

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function getHealth(account: InstagramAccount): { color: string; label: string; pct: number } {
  const now = Date.now();
  const expires = new Date(account.tokenExpiresAt).getTime();
  const daysUntilExpiry = (expires - now) / (1000 * 60 * 60 * 24);

  if (daysUntilExpiry > 30) {
    return { color: '#4ade80', label: 'Healthy', pct: 100 };
  } else if (daysUntilExpiry > 7) {
    return { color: '#60a5fa', label: 'Good', pct: 70 };
  } else if (daysUntilExpiry > 0) {
    return { color: '#fbbf24', label: 'Token Expiring', pct: 35 };
  } else {
    return { color: '#f87171', label: 'Token Expired', pct: 10 };
  }
}

export function AccountCard({ account }: AccountCardProps) {
  const gradient = GRADIENT_COLORS[hashString(account.id) % GRADIENT_COLORS.length];
  const health = getHealth(account);

  return (
    <div
      style={{
        backgroundColor: '#111113',
        border: '1px solid #27272a',
        borderRadius: 12,
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      {/* Avatar + identity */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            background: gradient,
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 16,
            fontWeight: 700,
            color: '#fff',
          }}
        >
          {account.username[0].toUpperCase()}
        </div>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: '#f4f4f5',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            @{account.username}
          </div>
          {account.niche && (
            <div
              style={{
                marginTop: 2,
                fontSize: 11,
                color: '#71717a',
                background: 'rgba(113,113,122,0.15)',
                border: '1px solid rgba(113,113,122,0.2)',
                borderRadius: 4,
                padding: '1px 6px',
                display: 'inline-block',
                textTransform: 'capitalize',
              }}
            >
              {account.niche}
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 0 }}>
        {[
          { label: 'Followers', value: formatNumber(account.followerCount) },
          { label: 'Following', value: formatNumber(account.followingCount) },
          { label: 'Posts', value: formatNumber(account.mediaCount) },
        ].map((stat, i) => (
          <div
            key={stat.label}
            style={{
              flex: 1,
              textAlign: 'center',
              borderRight: i < 2 ? '1px solid #27272a' : undefined,
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 700, color: '#e4e4e7' }}>{stat.value}</div>
            <div style={{ fontSize: 10, color: '#71717a', marginTop: 2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* Health bar */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: '#71717a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Account Health
          </span>
          <span style={{ fontSize: 11, color: health.color, fontWeight: 600 }}>{health.label}</span>
        </div>
        <div
          style={{
            width: '100%',
            height: 3,
            background: '#27272a',
            borderRadius: 2,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${health.pct}%`,
              height: '100%',
              background: health.color,
              borderRadius: 2,
              transition: 'width 0.3s ease',
            }}
          />
        </div>
      </div>
    </div>
  );
}
