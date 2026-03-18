import type {
  InstagramAccount,
  Post,
  PostMetrics,
  ScheduledPost,
  PaginatedResponse,
} from '@/types';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
    ...options,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(error.message ?? 'Request failed');
  }

  return res.json();
}

// Auth
export const api = {
  register(body: { name: string; email: string; password: string }) {
    return request<{ user: { id: string; email: string; name: string } }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(body) }
    );
  },

  login(body: { email: string; password: string }) {
    return request<{ user: { id: string; email: string; name: string }; token: string }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(body) }
    );
  },

  logout() {
    return request<void>('/auth/logout', { method: 'POST' });
  },

  // Instagram Accounts
  async getAccounts() {
    const res = await request<{ accounts: InstagramAccount[] }>('/api/accounts');
    return res.accounts;
  },

  async getAccount(id: string) {
    const res = await request<{ account: InstagramAccount }>(`/api/accounts/${id}`);
    return res.account;
  },

  async updateAccount(id: string, body: Partial<{ niche: string }>) {
    const res = await request<{ account: InstagramAccount }>(`/api/accounts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    return res.account;
  },

  deleteAccount(id: string) {
    return request<{ ok: boolean }>(`/api/accounts/${id}`, { method: 'DELETE' });
  },

  syncAccount(id: string) {
    return request<{ ok: boolean; message: string }>(`/api/accounts/${id}/sync`, { method: 'POST' });
  },

  // Feed — backend returns { data, total, pagination }
  getFeed(params?: { page?: number; limit?: number; mediaType?: string; accountId?: string }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return request<PaginatedResponse<Post>>(`/api/feed${qs ? `?${qs}` : ''}`);
  },

  // Posts
  async getPost(id: string) {
    const res = await request<{ post: Post }>(`/api/posts/${id}`);
    return res.post;
  },

  async getPostMetrics(id: string) {
    const res = await request<{ metrics: PostMetrics[] }>(`/api/posts/${id}/metrics`);
    return res.metrics;
  },

  // Virality — leaderboard returns paginated, trending returns { posts }
  getLeaderboard(params?: { limit?: number; niche?: string }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return request<PaginatedResponse<Post>>(`/api/virality/leaderboard${qs ? `?${qs}` : ''}`);
  },

  async getTrending(params?: { limit?: number }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    const res = await request<{ posts: Post[] }>(`/api/virality/trending${qs ? `?${qs}` : ''}`);
    return res.posts;
  },

  // Scheduler — backend returns { posts, pagination }
  async getScheduled(params?: { page?: number; limit?: number; status?: string }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    const res = await request<{ posts: ScheduledPost[]; pagination: { page: number; limit: number; total: number; pages: number } }>(`/api/scheduled${qs ? `?${qs}` : ''}`);
    return { data: res.posts, total: res.pagination.total, pagination: res.pagination } as PaginatedResponse<ScheduledPost>;
  },

  async createScheduled(body: {
    accountId: string;
    mediaType: string;
    caption: string;
    mediaUrls: string[];
    scheduledFor: string;
  }) {
    const res = await request<{ post: ScheduledPost }>('/api/scheduled', { method: 'POST', body: JSON.stringify(body) });
    return res.post;
  },

  async updateScheduled(id: string, body: Partial<{ caption: string; scheduledFor: string; status: string }>) {
    const res = await request<{ post: ScheduledPost }>(`/api/scheduled/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    return res.post;
  },

  deleteScheduled(id: string) {
    return request<{ ok: boolean }>(`/api/scheduled/${id}`, { method: 'DELETE' });
  },

  // File Upload — backend returns { url }
  async uploadFile(file: File) {
    const form = new FormData();
    form.append('file', file);
    return request<{ url: string }>('/api/upload', {
      method: 'POST',
      body: form,
      headers: {}, // Let browser set Content-Type for multipart
    });
  },

  // Analytics — backend wraps in { metrics }, { bestTimes }, { contentTypes }
  async getGrowth(accountId: string, params?: { days?: number }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    const res = await request<{ metrics: { followers: number; recordedAt: string }[] }>(
      `/api/analytics/${accountId}/growth${qs ? `?${qs}` : ''}`
    );
    return res.metrics;
  },

  async getEngagement(accountId: string, params?: { days?: number }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    const res = await request<{ metrics: { avgEngagementRate: number; recordedAt: string }[] }>(
      `/api/analytics/${accountId}/engagement${qs ? `?${qs}` : ''}`
    );
    return res.metrics;
  },

  async getBestTimes(accountId: string) {
    const res = await request<{ bestTimes: { hour: number; day: number; avgEngagement: number }[] }>(
      `/api/analytics/${accountId}/best-times`
    );
    return res.bestTimes;
  },

  async getContentTypes(accountId: string) {
    const res = await request<{ contentTypes: { type: string; avgEngagement: number; avgReach: number; postCount: number }[] }>(
      `/api/analytics/${accountId}/content-types`
    );
    return res.contentTypes.map((ct) => ({
      mediaType: ct.type,
      avgEngagement: ct.avgEngagement,
      count: ct.postCount,
    }));
  },
};
