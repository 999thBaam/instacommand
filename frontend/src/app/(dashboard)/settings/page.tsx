'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { InstagramAccount } from '@/types';

const NEXT_PUBLIC_API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getTokenStatus(tokenExpiresAt: string): {
  label: string;
  bg: string;
  text: string;
} {
  const msUntil = new Date(tokenExpiresAt).getTime() - Date.now();
  const daysUntil = msUntil / (1000 * 60 * 60 * 24);

  if (daysUntil < 0) {
    return { label: 'Expired', bg: 'rgba(248,113,113,0.12)', text: '#f87171' };
  }
  if (daysUntil < 7) {
    return { label: 'Expiring Soon', bg: 'rgba(251,191,36,0.12)', text: '#fbbf24' };
  }
  return { label: 'Active', bg: 'rgba(74,222,128,0.12)', text: '#4ade80' };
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

function formatFollowers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

interface Toast {
  id: number;
  type: 'success' | 'error';
  message: string;
}

let toastCounter = 0;

export default function SettingsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [accounts, setAccounts] = useState<InstagramAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<Record<string, boolean>>({});
  const [disconnecting, setDisconnecting] = useState<Record<string, boolean>>({});
  const [confirmDisconnect, setConfirmDisconnect] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  function addToast(type: 'success' | 'error', message: string) {
    const id = ++toastCounter;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }

  // Handle URL params on mount
  useEffect(() => {
    const igConnected = searchParams.get('ig_connected');
    const igError = searchParams.get('ig_error');

    if (igConnected === 'true') {
      addToast('success', 'Instagram account connected successfully!');
      // Clean URL
      router.replace('/settings');
    } else if (igError) {
      addToast('error', `Connection failed: ${decodeURIComponent(igError)}`);
      router.replace('/settings');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadAccounts() {
    try {
      const res = await api.getAccounts();
      setAccounts(res);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAccounts();
  }, []);

  async function handleSync(id: string) {
    setSyncing((prev) => ({ ...prev, [id]: true }));
    try {
      await api.syncAccount(id);
      addToast('success', 'Account synced successfully.');
      await loadAccounts();
    } catch (err: unknown) {
      addToast('error', err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncing((prev) => ({ ...prev, [id]: false }));
    }
  }

  async function handleDisconnect(id: string) {
    setDisconnecting((prev) => ({ ...prev, [id]: true }));
    try {
      await api.deleteAccount(id);
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      addToast('success', 'Account disconnected.');
    } catch (err: unknown) {
      addToast('error', err instanceof Error ? err.message : 'Failed to disconnect.');
    } finally {
      setDisconnecting((prev) => ({ ...prev, [id]: false }));
      setConfirmDisconnect(null);
    }
  }

  return (
    <div style={{ padding: '28px 32px', maxWidth: 760, margin: '0 auto' }}>
      {/* Toast stack */}
      <div
        style={{
          position: 'fixed',
          top: 20,
          right: 20,
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          pointerEvents: 'none',
        }}
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            style={{
              padding: '10px 16px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 500,
              boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
              pointerEvents: 'all',
              maxWidth: 320,
              backgroundColor: toast.type === 'success' ? '#14532d' : '#450a0a',
              border: `1px solid ${toast.type === 'success' ? '#16a34a' : '#b91c1c'}`,
              color: toast.type === 'success' ? '#4ade80' : '#f87171',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              animation: 'slideIn 0.2s ease',
            }}
          >
            <span>{toast.type === 'success' ? '✓' : '✕'}</span>
            {toast.message}
          </div>
        ))}
      </div>

      <style>{`
        @keyframes slideIn {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>

      {/* Page title */}
      <div style={{ marginBottom: 32 }}>
        <h1
          style={{
            fontSize: 22,
            fontWeight: 700,
            color: '#f4f4f5',
            margin: 0,
            letterSpacing: '-0.02em',
          }}
        >
          Settings
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: '#52525b' }}>
          Manage your connected accounts and preferences
        </p>
      </div>

      {/* Connected Accounts section */}
      <section style={{ marginBottom: 36 }}>
        <h2
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: '#52525b',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            margin: '0 0 14px',
          }}
        >
          Connected Accounts
        </h2>

        <div
          style={{
            backgroundColor: '#111113',
            border: '1px solid #27272a',
            borderRadius: 12,
            overflow: 'hidden',
          }}
        >
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  style={{
                    height: 72,
                    borderBottom: i < 2 ? '1px solid #1f1f23' : 'none',
                    backgroundColor: '#111113',
                    opacity: 1 - i * 0.2,
                  }}
                />
              ))}
            </div>
          ) : accounts.length === 0 ? (
            <div
              style={{
                padding: '32px 20px',
                textAlign: 'center',
                color: '#52525b',
                fontSize: 13,
              }}
            >
              No Instagram accounts connected yet.
            </div>
          ) : (
            accounts.map((account, idx) => {
              const gradient = GRADIENT_COLORS[hashString(account.id) % GRADIENT_COLORS.length];
              const tokenStatus = getTokenStatus(account.tokenExpiresAt);
              const isSyncing = syncing[account.id] ?? false;
              const isDisconnecting = disconnecting[account.id] ?? false;
              const isLast = idx === accounts.length - 1;

              return (
                <div
                  key={account.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '14px 18px',
                    borderBottom: isLast ? 'none' : '1px solid #1f1f23',
                  }}
                >
                  {/* Avatar */}
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: '50%',
                      background: gradient,
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 15,
                      fontWeight: 700,
                      color: '#fff',
                    }}
                  >
                    {account.username[0].toUpperCase()}
                  </div>

                  {/* Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: '#f4f4f5',
                        }}
                      >
                        @{account.username}
                      </span>
                      <span style={{ fontSize: 12, color: '#71717a' }}>
                        {formatFollowers(account.followerCount)} followers
                      </span>
                      {/* Token status badge */}
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 600,
                          padding: '2px 7px',
                          borderRadius: 20,
                          backgroundColor: tokenStatus.bg,
                          color: tokenStatus.text,
                        }}
                      >
                        {tokenStatus.label}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: '#52525b', marginTop: 2 }}>
                      Last synced {formatRelativeTime(account.lastSyncedAt)}
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button
                      onClick={() => handleSync(account.id)}
                      disabled={isSyncing || isDisconnecting}
                      style={{
                        padding: '5px 12px',
                        borderRadius: 7,
                        fontSize: 12,
                        fontWeight: 500,
                        background: 'transparent',
                        border: '1px solid #3f3f46',
                        color: '#a1a1aa',
                        cursor: isSyncing || isDisconnecting ? 'not-allowed' : 'pointer',
                        opacity: isSyncing || isDisconnecting ? 0.5 : 1,
                        transition: 'all 0.12s ease',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      {isSyncing ? (
                        <>
                          <span
                            style={{
                              display: 'inline-block',
                              width: 10,
                              height: 10,
                              border: '1.5px solid rgba(161,161,170,0.3)',
                              borderTopColor: '#a1a1aa',
                              borderRadius: '50%',
                              animation: 'spin 0.7s linear infinite',
                            }}
                          />
                          Syncing…
                        </>
                      ) : (
                        'Sync Now'
                      )}
                    </button>

                    <button
                      onClick={() => setConfirmDisconnect(account.id)}
                      disabled={isSyncing || isDisconnecting}
                      style={{
                        padding: '5px 12px',
                        borderRadius: 7,
                        fontSize: 12,
                        fontWeight: 500,
                        background: 'transparent',
                        border: '1px solid rgba(239,68,68,0.3)',
                        color: '#f87171',
                        cursor: isSyncing || isDisconnecting ? 'not-allowed' : 'pointer',
                        opacity: isSyncing || isDisconnecting ? 0.5 : 1,
                        transition: 'all 0.12s ease',
                      }}
                    >
                      {isDisconnecting ? 'Removing…' : 'Disconnect'}
                    </button>
                  </div>
                </div>
              );
            })
          )}

          {/* Connect button */}
          {!loading && (
            <div
              style={{
                padding: '14px 18px',
                borderTop: accounts.length > 0 ? '1px solid #1f1f23' : 'none',
              }}
            >
              <a
                href={`${NEXT_PUBLIC_API_URL}/auth/instagram/connect`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 16px',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  backgroundColor: '#6366f1',
                  color: '#fff',
                  textDecoration: 'none',
                  transition: 'background-color 0.12s ease',
                }}
                onMouseEnter={(e) =>
                  ((e.currentTarget as HTMLAnchorElement).style.backgroundColor = '#4f46e5')
                }
                onMouseLeave={(e) =>
                  ((e.currentTarget as HTMLAnchorElement).style.backgroundColor = '#6366f1')
                }
              >
                + Connect Instagram Account
              </a>
            </div>
          )}
        </div>
      </section>

      {/* Team Members section */}
      <section>
        <h2
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: '#52525b',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            margin: '0 0 14px',
          }}
        >
          Team Members
        </h2>

        <div
          style={{
            backgroundColor: '#111113',
            border: '1px solid #27272a',
            borderRadius: 12,
            padding: '32px 24px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 44,
              height: 44,
              borderRadius: '50%',
              backgroundColor: '#18181b',
              border: '1px solid #27272a',
              marginBottom: 12,
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#52525b"
              strokeWidth="1.5"
            >
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div style={{ fontSize: 14, fontWeight: 600, color: '#71717a', marginBottom: 4 }}>
            Coming Soon
          </div>
          <div style={{ fontSize: 12, color: '#3f3f46' }}>
            Team collaboration features are on the roadmap
          </div>
        </div>
      </section>

      {/* Confirm disconnect modal */}
      {confirmDisconnect && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            backgroundColor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setConfirmDisconnect(null)}
        >
          <div
            style={{
              backgroundColor: '#111113',
              border: '1px solid #27272a',
              borderRadius: 14,
              padding: 24,
              maxWidth: 360,
              width: '100%',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700, color: '#f4f4f5' }}>
              Disconnect Account
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: 13, color: '#71717a', lineHeight: 1.5 }}>
              Are you sure? This will remove the account from InstaCommand and delete all associated
              data. This action cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                onClick={() => setConfirmDisconnect(null)}
                style={{
                  padding: '7px 16px',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 500,
                  background: 'transparent',
                  border: '1px solid #3f3f46',
                  color: '#a1a1aa',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleDisconnect(confirmDisconnect)}
                style={{
                  padding: '7px 16px',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  backgroundColor: 'rgba(239,68,68,0.15)',
                  border: '1px solid rgba(239,68,68,0.3)',
                  color: '#f87171',
                  cursor: 'pointer',
                }}
              >
                Disconnect
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
