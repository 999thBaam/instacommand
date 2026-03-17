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
  getAccounts() {
    return request<InstagramAccount[]>('/accounts');
  },

  getAccount(id: string) {
    return request<InstagramAccount>(`/accounts/${id}`);
  },

  updateAccount(id: string, body: Partial<{ niche: string }>) {
    return request<InstagramAccount>(`/accounts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  deleteAccount(id: string) {
    return request<void>(`/accounts/${id}`, { method: 'DELETE' });
  },

  syncAccount(id: string) {
    return request<{ message: string }>(`/accounts/${id}/sync`, { method: 'POST' });
  },

  // Feed & Posts
  getFeed(params?: { page?: number; limit?: number; mediaType?: string; accountId?: string }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return request<PaginatedResponse<Post>>(`/posts/feed${qs ? `?${qs}` : ''}`);
  },

  getPost(id: string) {
    return request<Post>(`/posts/${id}`);
  },

  getPostMetrics(id: string) {
    return request<PostMetrics[]>(`/posts/${id}/metrics`);
  },

  // Leaderboard & Trending
  getLeaderboard(params?: { limit?: number; niche?: string }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return request<Post[]>(`/posts/leaderboard${qs ? `?${qs}` : ''}`);
  },

  getTrending(params?: { limit?: number }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return request<Post[]>(`/posts/trending${qs ? `?${qs}` : ''}`);
  },

  // Scheduler
  getScheduled(params?: { page?: number; limit?: number; status?: string }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return request<PaginatedResponse<ScheduledPost>>(`/scheduler${qs ? `?${qs}` : ''}`);
  },

  createScheduled(body: {
    accountId: string;
    mediaType: string;
    caption: string;
    mediaUrls: string[];
    scheduledFor: string;
  }) {
    return request<ScheduledPost>('/scheduler', { method: 'POST', body: JSON.stringify(body) });
  },

  updateScheduled(id: string, body: Partial<{ caption: string; scheduledFor: string; status: string }>) {
    return request<ScheduledPost>(`/scheduler/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  deleteScheduled(id: string) {
    return request<void>(`/scheduler/${id}`, { method: 'DELETE' });
  },

  // File Upload
  uploadFile(file: File) {
    const form = new FormData();
    form.append('file', file);
    return request<{ url: string; publicId: string }>('/upload', {
      method: 'POST',
      body: form,
      headers: {}, // Let browser set Content-Type for multipart
    });
  },

  // Analytics
  getGrowth(accountId: string, params?: { days?: number }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return request<{ date: string; followerCount: number }[]>(
      `/analytics/${accountId}/growth${qs ? `?${qs}` : ''}`
    );
  },

  getEngagement(accountId: string, params?: { days?: number }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return request<{ date: string; engagementRate: number }[]>(
      `/analytics/${accountId}/engagement${qs ? `?${qs}` : ''}`
    );
  },

  getBestTimes(accountId: string) {
    return request<{ hour: number; day: number; avgEngagement: number }[]>(
      `/analytics/${accountId}/best-times`
    );
  },

  getContentTypes(accountId: string) {
    return request<{ mediaType: string; avgEngagement: number; count: number }[]>(
      `/analytics/${accountId}/content-types`
    );
  },
};
