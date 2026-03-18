'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { InstagramAccount, Post } from '@/types';
import { PostCard } from '@/components/post-card';
import { FilterBar } from '@/components/filter-bar';

export default function FeedPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [mediaType, setMediaType] = useState('');
  const [sort, setSort] = useState('recent');
  const [accounts, setAccounts] = useState<InstagramAccount[]>([]);

  useEffect(() => {
    api.getAccounts().then(setAccounts).catch(() => {});
  }, []);

  async function handleSyncAll() {
    setSyncing(true);
    try {
      await Promise.all(accounts.map((a) => api.syncAccount(a.id)));
      await new Promise((r) => setTimeout(r, 5000));
      await fetchFeed(1, true);
    } catch {}
    setSyncing(false);
  }

  const fetchFeed = useCallback(
    async (pageNum: number, replace: boolean) => {
      try {
        const params: { page: number; limit: number; mediaType?: string } = {
          page: pageNum,
          limit: 20,
        };
        if (mediaType) params.mediaType = mediaType;

        // For sort=virality or trending, we use the respective endpoints
        let result: Post[];
        if (sort === 'virality') {
          result = await api.getLeaderboard({ limit: 20 * pageNum });
          const data = result.slice((pageNum - 1) * 20, pageNum * 20);
          if (replace) {
            setPosts(data);
          } else {
            setPosts((prev) => [...prev, ...data]);
          }
          setHasMore(data.length === 20);
          return;
        }
        if (sort === 'trending') {
          result = await api.getTrending({ limit: 20 * pageNum });
          const data = result.slice((pageNum - 1) * 20, pageNum * 20);
          if (replace) {
            setPosts(data);
          } else {
            setPosts((prev) => [...prev, ...data]);
          }
          setHasMore(data.length === 20);
          return;
        }

        const res = await api.getFeed(params);
        if (replace) {
          setPosts(res.data);
        } else {
          setPosts((prev) => [...prev, ...res.data]);
        }
        setHasMore(res.data.length === 20 && res.total > pageNum * 20);
      } catch {
        // silently fail — backend may not be running locally
      }
    },
    [mediaType, sort]
  );

  useEffect(() => {
    setPage(1);
    setLoading(true);
    fetchFeed(1, true).finally(() => setLoading(false));
  }, [mediaType, sort, fetchFeed]);

  async function loadMore() {
    const next = page + 1;
    setLoadingMore(true);
    await fetchFeed(next, false);
    setPage(next);
    setLoadingMore(false);
  }

  return (
    <div style={{ padding: '28px 32px', maxWidth: 860, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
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
            Post Feed
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#52525b' }}>
            Latest posts across all connected accounts
          </p>
        </div>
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
          {syncing ? 'Syncing...' : 'Sync Now'}
        </button>
      </div>

      {/* Filters */}
      <div style={{ marginBottom: 20 }}>
        <FilterBar
          mediaType={mediaType}
          sort={sort}
          onMediaTypeChange={(v) => setMediaType(v)}
          onSortChange={(v) => setSort(v)}
        />
      </div>

      {/* Content */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              style={{
                height: 100,
                borderRadius: 10,
                background: '#111113',
                border: '1px solid #27272a',
                animation: 'pulse 1.5s ease-in-out infinite',
                opacity: 1 - i * 0.12,
              }}
            />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 20px',
            color: '#52525b',
          }}
        >
          <div style={{ fontSize: 32, marginBottom: 12 }}>—</div>
          <div style={{ fontSize: 14 }}>No posts found</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>
            Connect an Instagram account and sync to see posts here
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>

          {hasMore && (
            <div style={{ marginTop: 20, textAlign: 'center' }}>
              <button
                onClick={loadMore}
                disabled={loadingMore}
                style={{
                  padding: '8px 24px',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 500,
                  color: '#a1a1aa',
                  background: 'transparent',
                  border: '1px solid #3f3f46',
                  cursor: loadingMore ? 'not-allowed' : 'pointer',
                  opacity: loadingMore ? 0.5 : 1,
                  transition: 'all 0.15s ease',
                }}
              >
                {loadingMore ? 'Loading...' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
