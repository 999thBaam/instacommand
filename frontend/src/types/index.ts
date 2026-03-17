export interface User {
  id: string;
  email: string;
  name: string;
}

export interface InstagramAccount {
  id: string;
  username: string;
  profilePicUrl: string;
  followerCount: number;
  followingCount: number;
  mediaCount: number;
  niche: string;
  tokenExpiresAt: string;
  lastSyncedAt: string;
}

export interface PostMetrics {
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  reach: number;
  impressions: number;
  engagementRate: number;
  viralityScore: number;
  recordedAt: string;
}

export interface Post {
  id: string;
  accountId: string;
  mediaType: 'reel' | 'carousel' | 'image';
  caption: string;
  permalink: string;
  thumbnailUrl: string;
  publishedAt: string;
  account: {
    username: string;
    profilePicUrl: string;
    followerCount: number;
  };
  latestMetrics: PostMetrics | null;
}

export interface ScheduledPost {
  id: string;
  accountId: string;
  mediaType: 'reel' | 'carousel' | 'image';
  caption: string;
  mediaUrls: string[];
  scheduledFor: string;
  status: string;
  errorMessage?: string;
  account: {
    username: string;
    profilePicUrl: string;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}
