'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { InstagramAccount } from '@/types';
import { AccountCard } from '@/components/account-card';

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<InstagramAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  function fetchAccounts() {
    return api.getAccounts().then(setAccounts).catch(() => {});
  }

  useEffect(() => {
    fetchAccounts().finally(() => setLoading(false));
  }, []);

  async function handleSyncAll() {
    setSyncing(true);
    try {
      await Promise.all(accounts.map((a) => api.syncAccount(a.id)));
      // Wait a few seconds for sync jobs to process, then refresh
      await new Promise((r) => setTimeout(r, 5000));
      await fetchAccounts();
    } catch {}
    setSyncing(false);
  }

  return (
    <div style={{ padding: '28px 32px' }}>
      {/* Header */}
      <div style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <h1
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: '#f4f4f5',
                margin: 0,
                letterSpacing: '-0.02em',
              }}
            >
              Accounts Overview
            </h1>
            {!loading && (
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 500,
                  color: '#52525b',
                  background: '#18181b',
                  border: '1px solid #27272a',
                  borderRadius: 20,
                  padding: '1px 9px',
                }}
              >
                {accounts.length}
              </span>
            )}
          </div>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#52525b' }}>
            Manage and monitor your connected Instagram accounts
          </p>
        </div>
        {accounts.length > 0 && (
          <button
            onClick={handleSyncAll}
            disabled={syncing}
            style={{
              padding: '8px 16px',
              fontSize: 13,
              fontWeight: 600,
              color: '#fff',
              background: syncing ? '#3f3f46' : '#6366f1',
              border: 'none',
              borderRadius: 8,
              cursor: syncing ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {syncing ? 'Syncing...' : 'Sync All'}
          </button>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: 16,
          }}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              style={{
                height: 180,
                borderRadius: 12,
                background: '#111113',
                border: '1px solid #27272a',
                opacity: 1 - i * 0.1,
              }}
            />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '80px 20px',
            color: '#52525b',
          }}
        >
          <div style={{ fontSize: 32, marginBottom: 12 }}>—</div>
          <div style={{ fontSize: 14 }}>No accounts connected</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>
            Connect your Instagram accounts via Settings to get started
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: 16,
          }}
        >
          {accounts.map((account) => (
            <AccountCard key={account.id} account={account} />
          ))}
        </div>
      )}
    </div>
  );
}
