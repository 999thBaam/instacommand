import { Worker, Job } from 'bullmq';
import { redis } from '../lib/redis';
import prisma from '../lib/prisma';
import { getProfile, getRecentMedia, getMediaInsights } from '../services/instagram-api';
import { computeViralityScore } from '../services/virality';
import { MediaType } from '../generated/prisma/client';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SyncPostMetricsJobData {
  accountId: string;
}

// ─── Media type mapping ───────────────────────────────────────────────────────

function mapMediaType(igMediaType: string): MediaType {
  switch (igMediaType) {
    case 'VIDEO':
      return MediaType.reel;
    case 'CAROUSEL_ALBUM':
      return MediaType.carousel;
    default:
      return MediaType.image;
  }
}

// ─── Worker ───────────────────────────────────────────────────────────────────

async function syncSingleAccount(accountId: string) {
  const account = await prisma.instagramAccount.findUnique({
    where: { id: accountId },
  });

  if (!account) {
    throw new Error(`Account not found: ${accountId}`);
  }

  // Update profile stats
  const profile = await getProfile(account.igUserId, account.accessToken);
  await prisma.instagramAccount.update({
    where: { id: accountId },
    data: {
      followerCount: profile.followers_count,
      followingCount: profile.follows_count,
      mediaCount: profile.media_count,
      username: profile.username,
      profilePicUrl: profile.profile_picture_url ?? account.profilePicUrl,
      lastSyncedAt: new Date(),
    },
  });

  // Fetch recent media
  const mediaItems = await getRecentMedia(account.igUserId, account.accessToken);

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  for (const media of mediaItems) {
    const publishedAt = new Date(media.timestamp);

    // Only process posts within the last 7 days
    if (publishedAt < sevenDaysAgo) continue;

    // Upsert Post record
    const post = await prisma.post.upsert({
      where: {
        id: await getOrCreatePostId(accountId, media.id),
      },
      update: {
        mediaType: mapMediaType(media.media_type),
        caption: media.caption ?? null,
        permalink: media.permalink ?? null,
        thumbnailUrl: media.thumbnail_url ?? null,
        publishedAt,
      },
      create: {
        accountId,
        igMediaId: media.id,
        mediaType: mapMediaType(media.media_type),
        caption: media.caption ?? null,
        permalink: media.permalink ?? null,
        thumbnailUrl: media.thumbnail_url ?? null,
        publishedAt,
      },
    });

    // Fetch insights
    const insights = await getMediaInsights(media.id, account.accessToken);

    // Compute engagement rate: (likes + comments) / reach (0 if reach=0)
    const engagementRate =
      insights.reach > 0
        ? (insights.likes + insights.comments) / insights.reach
        : 0;

    // Compute virality score
    const viralityScore = await computeViralityScore(
      post.id,
      accountId,
      insights,
      profile.followers_count
    );

    // Create PostMetric row
    await prisma.postMetric.create({
      data: {
        postId: post.id,
        likes: insights.likes,
        comments: insights.comments,
        shares: insights.shares,
        saves: insights.saves,
        reach: insights.reach,
        impressions: insights.impressions,
        engagementRate,
        viralityScore,
      },
    });
  }
}

export const syncPostMetricsWorker = new Worker(
  'sync-post-metrics',
  async (job: Job<SyncPostMetricsJobData>) => {
    const { accountId } = job.data;

    if (accountId) {
      // Single account sync (manual trigger)
      await syncSingleAccount(accountId);
    } else {
      // Sync all accounts (recurring job)
      const accounts = await prisma.instagramAccount.findMany({
        select: { id: true },
      });
      for (const acc of accounts) {
        await syncSingleAccount(acc.id);
      }
    }
  },
  { connection: redis as any }
);

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Find existing post by igMediaId+accountId, or return a sentinel UUID that
 * triggers the `create` branch of the upsert.
 *
 * Because Prisma's upsert requires a unique field for `where`, we look up the
 * existing post first and return its id, or a non-existent id so the upsert
 * falls through to `create`.
 */
async function getOrCreatePostId(accountId: string, igMediaId: string): Promise<string> {
  const existing = await prisma.post.findFirst({
    where: { accountId, igMediaId },
    select: { id: true },
  });
  // Return existing id (triggers update) or a nil UUID (triggers create)
  return existing?.id ?? '00000000-0000-0000-0000-000000000000';
}

syncPostMetricsWorker.on('completed', (job: Job) => {
  console.log(`[sync-post-metrics] Job ${job.id} completed`);
});

syncPostMetricsWorker.on('failed', (job: Job | undefined, err: Error) => {
  console.error(`[sync-post-metrics] Job ${job?.id} failed:`, err.message);
});

export default syncPostMetricsWorker;
