import { decrypt } from '../lib/encryption';

const BASE_URL = 'https://graph.facebook.com/v19.0';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface IgProfile {
  id: string;
  username: string;
  profile_picture_url?: string;
  followers_count: number;
  follows_count: number;
  media_count: number;
}

export interface IgMedia {
  id: string;
  media_type: string;
  caption?: string;
  permalink?: string;
  thumbnail_url?: string;
  timestamp: string;
}

export interface IgMediaInsights {
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  reach: number;
  impressions: number;
}

export interface IgTokenRefresh {
  token: string;
  expiresIn: number;
}

export interface IgCreateContainerOptions {
  imageUrl?: string;
  videoUrl?: string;
  caption?: string;
  isCarouselItem?: boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function decryptToken(encryptedToken: string): string {
  return decrypt(encryptedToken);
}

async function igFetch<T>(url: string, params: Record<string, string> = {}): Promise<T> {
  const urlObj = new URL(url);
  for (const [k, v] of Object.entries(params)) {
    urlObj.searchParams.set(k, v);
  }
  const res = await fetch(urlObj.toString());
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Instagram API error ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

// ─── Service Functions ────────────────────────────────────────────────────────

/**
 * Fetch the user's Instagram profile.
 */
export async function getProfile(igUserId: string, encryptedToken: string): Promise<IgProfile> {
  const accessToken = decryptToken(encryptedToken);
  const data = await igFetch<IgProfile>(`${BASE_URL}/${igUserId}`, {
    fields: 'id,username,profile_picture_url,followers_count,follows_count,media_count',
    access_token: accessToken,
  });
  return data;
}

/**
 * Fetch up to 50 recent media items for the account.
 */
export async function getRecentMedia(igUserId: string, encryptedToken: string): Promise<IgMedia[]> {
  const accessToken = decryptToken(encryptedToken);
  const data = await igFetch<{ data: IgMedia[] }>(`${BASE_URL}/${igUserId}/media`, {
    fields: 'id,media_type,caption,permalink,thumbnail_url,timestamp',
    limit: '50',
    access_token: accessToken,
  });
  return data.data ?? [];
}

/**
 * Fetch insights for a single media item. Falls back to zeros on error.
 */
export async function getMediaInsights(
  mediaId: string,
  encryptedToken: string
): Promise<IgMediaInsights> {
  const zeros: IgMediaInsights = {
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0,
    reach: 0,
    impressions: 0,
  };

  try {
    const accessToken = decryptToken(encryptedToken);
    const data = await igFetch<{ data: Array<{ name: string; values: Array<{ value: number }> }> }>(
      `${BASE_URL}/${mediaId}/insights`,
      {
        metric: 'likes,comments,shares,saved,reach,impressions',
        access_token: accessToken,
      }
    );

    const result = { ...zeros };
    for (const metric of data.data ?? []) {
      const value = metric.values?.[0]?.value ?? 0;
      switch (metric.name) {
        case 'likes':
          result.likes = value;
          break;
        case 'comments':
          result.comments = value;
          break;
        case 'shares':
          result.shares = value;
          break;
        case 'saved':
          result.saves = value;
          break;
        case 'reach':
          result.reach = value;
          break;
        case 'impressions':
          result.impressions = value;
          break;
      }
    }
    return result;
  } catch {
    return zeros;
  }
}

/**
 * Refresh a long-lived token. Returns new token and expiresIn seconds.
 */
export async function refreshLongLivedToken(
  encryptedToken: string
): Promise<IgTokenRefresh> {
  const accessToken = decryptToken(encryptedToken);
  const data = await igFetch<{ access_token: string; expires_in: number }>(
    `${BASE_URL}/refresh_access_token`,
    {
      grant_type: 'ig_refresh_token',
      access_token: accessToken,
    }
  );
  return { token: data.access_token, expiresIn: data.expires_in };
}

/**
 * Create a media container for an image, video, or carousel item.
 * Returns the container ID.
 */
export async function createMediaContainer(
  igUserId: string,
  encryptedToken: string,
  options: IgCreateContainerOptions
): Promise<string> {
  const accessToken = decryptToken(encryptedToken);
  const params: Record<string, string> = { access_token: accessToken };

  if (options.imageUrl) {
    params.image_url = options.imageUrl;
    params.media_type = 'IMAGE';
  } else if (options.videoUrl) {
    params.video_url = options.videoUrl;
    params.media_type = 'REELS';
  }

  if (options.caption) {
    params.caption = options.caption;
  }

  if (options.isCarouselItem) {
    params.is_carousel_item = 'true';
  }

  const url = new URL(`${BASE_URL}/${igUserId}/media`);
  const res = await fetch(url.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Instagram API error ${res.status}: ${body}`);
  }

  const data = (await res.json()) as { id: string };
  return data.id;
}

/**
 * Check the upload/processing status of a media container.
 * Returns status string: FINISHED | IN_PROGRESS | ERROR | etc.
 */
export async function getContainerStatus(
  containerId: string,
  encryptedToken: string
): Promise<string> {
  const accessToken = decryptToken(encryptedToken);
  const data = await igFetch<{ status_code: string }>(`${BASE_URL}/${containerId}`, {
    fields: 'status_code',
    access_token: accessToken,
  });
  return data.status_code;
}

/**
 * Publish a finished media container. Returns the published media ID.
 */
export async function publishContainer(
  igUserId: string,
  containerId: string,
  encryptedToken: string
): Promise<string> {
  const accessToken = decryptToken(encryptedToken);
  const params = new URLSearchParams({
    creation_id: containerId,
    access_token: accessToken,
  });

  const res = await fetch(`${BASE_URL}/${igUserId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Instagram API error ${res.status}: ${body}`);
  }

  const data = (await res.json()) as { id: string };
  return data.id;
}

/**
 * Create a carousel container from a list of child container IDs.
 * Returns the carousel container ID.
 */
export async function createCarouselContainer(
  igUserId: string,
  encryptedToken: string,
  childrenIds: string[],
  caption?: string
): Promise<string> {
  const accessToken = decryptToken(encryptedToken);
  const params: Record<string, string> = {
    media_type: 'CAROUSEL',
    children: childrenIds.join(','),
    access_token: accessToken,
  };

  if (caption) {
    params.caption = caption;
  }

  const res = await fetch(`${BASE_URL}/${igUserId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Instagram API error ${res.status}: ${body}`);
  }

  const data = (await res.json()) as { id: string };
  return data.id;
}
