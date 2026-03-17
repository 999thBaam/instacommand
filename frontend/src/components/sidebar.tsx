'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { InstagramAccount } from '@/types';

const NAV_GROUPS = [
  {
    label: 'Dashboard',
    items: [
      { href: '/feed', label: 'Feed' },
      { href: '/accounts', label: 'Accounts' },
      { href: '/virality', label: 'Virality' },
    ],
  },
  {
    label: 'Manage',
    items: [
      { href: '/scheduler', label: 'Scheduler' },
      { href: '/analytics', label: 'Analytics' },
    ],
  },
  {
    label: 'System',
    items: [
      { href: '/settings', label: 'Settings' },
    ],
  },
];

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

function isTokenExpiringSoon(tokenExpiresAt: string): boolean {
  const expires = new Date(tokenExpiresAt).getTime();
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  return expires - Date.now() < sevenDays;
}

export function Sidebar() {
  const pathname = usePathname();
  const [accounts, setAccounts] = useState<InstagramAccount[]>([]);

  useEffect(() => {
    api.getAccounts().then(setAccounts).catch(() => {});
  }, []);

  return (
    <aside
      style={{
        width: 240,
        flexShrink: 0,
        backgroundColor: '#0a0a0b',
        borderRight: '1px solid #1a1a1f',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        position: 'sticky',
        top: 0,
        overflowY: 'auto',
      }}
    >
      {/* Brand */}
      <div
        style={{
          padding: '20px 16px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          borderBottom: '1px solid #1a1a1f',
        }}
      >
        <div
          style={{
            backgroundColor: '#6366f1',
            borderRadius: 8,
            width: 32,
            height: 32,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 13,
            fontWeight: 800,
            color: '#fff',
            letterSpacing: '-0.02em',
            flexShrink: 0,
          }}
        >
          IC
        </div>
        <span
          style={{
            fontSize: 15,
            fontWeight: 700,
            color: '#f4f4f5',
            letterSpacing: '-0.02em',
          }}
        >
          InstaCommand
        </span>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '12px 8px' }}>
        {NAV_GROUPS.map((group) => (
          <div key={group.label} style={{ marginBottom: 20 }}>
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: '#52525b',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                padding: '0 8px',
                marginBottom: 4,
              }}
            >
              {group.label}
            </div>
            {group.items.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '7px 8px',
                    borderRadius: 6,
                    fontSize: 13,
                    fontWeight: isActive ? 600 : 400,
                    color: isActive ? '#e4e4e7' : '#71717a',
                    textDecoration: 'none',
                    position: 'relative',
                    backgroundColor: isActive ? 'rgba(99,102,241,0.1)' : 'transparent',
                    borderLeft: isActive ? '2px solid #6366f1' : '2px solid transparent',
                    transition: 'all 0.12s ease',
                    marginBottom: 1,
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Connected accounts */}
      {accounts.length > 0 && (
        <div
          style={{
            borderTop: '1px solid #1a1a1f',
            padding: '12px 8px',
          }}
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: '#52525b',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              padding: '0 8px',
              marginBottom: 8,
            }}
          >
            Connected
          </div>
          {accounts.map((account) => {
            const expiring = isTokenExpiringSoon(account.tokenExpiresAt);
            const gradient = GRADIENT_COLORS[hashString(account.id) % GRADIENT_COLORS.length];
            return (
              <div
                key={account.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '5px 8px',
                  borderRadius: 6,
                }}
              >
                {/* Avatar circle */}
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: gradient,
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 10,
                    fontWeight: 700,
                    color: '#fff',
                    position: 'relative',
                  }}
                >
                  {account.username[0].toUpperCase()}
                  {/* Status dot */}
                  <span
                    style={{
                      position: 'absolute',
                      bottom: -1,
                      right: -1,
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: expiring ? '#f59e0b' : '#4ade80',
                      border: '1.5px solid #0a0a0b',
                    }}
                  />
                </div>
                <span
                  style={{
                    fontSize: 12,
                    color: '#a1a1aa',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  @{account.username}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
