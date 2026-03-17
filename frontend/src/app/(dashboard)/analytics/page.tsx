'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { InstagramAccount } from '@/types';
import { GrowthChart } from '@/components/charts/growth-chart';
import { EngagementChart } from '@/components/charts/engagement-chart';
import { Heatmap } from '@/components/charts/heatmap';
import { ContentTypeChart } from '@/components/charts/content-type-chart';

interface GrowthPoint {
  date: string;
  followerCount: number;
}

interface EngagementPoint {
  date: string;
  engagementRate: number;
}

interface BestTimePoint {
  hour: number;
  day: number;
  avgEngagement: number;
}

interface ContentTypePoint {
  mediaType: string;
  avgEngagement: number;
  count: number;
}

function ChartCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        backgroundColor: '#111113',
        border: '1px solid #27272a',
        borderRadius: 12,
        padding: '18px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <h3
        style={{
          margin: 0,
          fontSize: 13,
          fontWeight: 600,
          color: '#a1a1aa',
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
        }}
      >
        {title}
      </h3>
      {children}
    </div>
  );
}

export default function AnalyticsPage() {
  const [accounts, setAccounts] = useState<InstagramAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [growthDays, setGrowthDays] = useState(30);
  const [engagementDays] = useState(30);

  const [growth, setGrowth] = useState<GrowthPoint[]>([]);
  const [engagement, setEngagement] = useState<EngagementPoint[]>([]);
  const [bestTimes, setBestTimes] = useState<BestTimePoint[]>([]);
  const [contentTypes, setContentTypes] = useState<ContentTypePoint[]>([]);

  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [loadingCharts, setLoadingCharts] = useState(false);

  // Load accounts on mount
  useEffect(() => {
    api
      .getAccounts()
      .then((res) => {
        setAccounts(res);
        if (res.length > 0) setSelectedAccountId(res[0].id);
      })
      .catch(() => {})
      .finally(() => setLoadingAccounts(false));
  }, []);

  // Load chart data when account or period changes
  useEffect(() => {
    if (!selectedAccountId) return;

    setLoadingCharts(true);

    Promise.all([
      api.getGrowth(selectedAccountId, { days: growthDays }),
      api.getEngagement(selectedAccountId, { days: engagementDays }),
      api.getBestTimes(selectedAccountId),
      api.getContentTypes(selectedAccountId),
    ])
      .then(([g, e, bt, ct]) => {
        setGrowth(g);
        setEngagement(e);
        setBestTimes(bt);
        setContentTypes(ct);
      })
      .catch(() => {})
      .finally(() => setLoadingCharts(false));
  }, [selectedAccountId, growthDays, engagementDays]);

  return (
    <div style={{ padding: '28px 32px', maxWidth: 1100, margin: '0 auto' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          marginBottom: 28,
          gap: 16,
          flexWrap: 'wrap',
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
            Analytics
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#52525b' }}>
            Insights and performance metrics for your accounts
          </p>
        </div>

        {/* Account selector */}
        {!loadingAccounts && accounts.length > 0 && (
          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            style={{
              padding: '8px 32px 8px 12px',
              borderRadius: 8,
              border: '1px solid #3f3f46',
              backgroundColor: '#111113',
              color: '#f4f4f5',
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
              outline: 'none',
              appearance: 'none',
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2371717a' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 10px center',
              colorScheme: 'dark',
            }}
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                @{acc.username}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* No accounts */}
      {!loadingAccounts && accounts.length === 0 && (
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
            Connect an Instagram account in Settings to view analytics
          </div>
        </div>
      )}

      {/* Charts grid */}
      {(loadingAccounts || selectedAccountId) && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 16,
          }}
        >
          {/* Growth */}
          <ChartCard title="Follower Growth">
            {loadingCharts ? (
              <div style={{ height: 200, borderRadius: 8, background: '#18181b' }} />
            ) : (
              <GrowthChart
                data={growth}
                period={growthDays}
                onPeriodChange={(days) => setGrowthDays(days)}
              />
            )}
          </ChartCard>

          {/* Engagement */}
          <ChartCard title="Engagement Rate">
            {loadingCharts ? (
              <div style={{ height: 200, borderRadius: 8, background: '#18181b' }} />
            ) : (
              <EngagementChart data={engagement} />
            )}
          </ChartCard>

          {/* Best times heatmap */}
          <ChartCard title="Best Times to Post">
            {loadingCharts ? (
              <div style={{ height: 160, borderRadius: 8, background: '#18181b' }} />
            ) : (
              <Heatmap data={bestTimes} />
            )}
          </ChartCard>

          {/* Content types */}
          <ChartCard title="Content Performance">
            {loadingCharts ? (
              <div style={{ height: 200, borderRadius: 8, background: '#18181b' }} />
            ) : (
              <ContentTypeChart data={contentTypes} />
            )}
          </ChartCard>
        </div>
      )}
    </div>
  );
}
