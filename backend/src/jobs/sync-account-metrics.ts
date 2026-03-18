import { Worker, Job } from 'bullmq';
import { redis } from '../lib/redis';
import prisma from '../lib/prisma';

// ─── Worker ───────────────────────────────────────────────────────────────────

export const syncAccountMetricsWorker = new Worker(
  'sync-account-metrics',
  async (_job: Job) => {
    // Fetch all accounts
    const accounts = await prisma.instagramAccount.findMany();

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    for (const account of accounts) {
      // Get recent 30-day post metrics: all post metrics for this account's posts
      const recentMetrics = await prisma.postMetric.findMany({
        where: {
          post: { accountId: account.id },
          recordedAt: { gte: thirtyDaysAgo },
        },
        select: {
          postId: true,
          engagementRate: true,
          recordedAt: true,
        },
        orderBy: { recordedAt: 'desc' },
      });

      // Keep only the latest metric per post (distinct by postId)
      const latestByPost = new Map<string, { engagementRate: number }>();
      for (const metric of recentMetrics) {
        if (!latestByPost.has(metric.postId)) {
          latestByPost.set(metric.postId, { engagementRate: metric.engagementRate });
        }
      }

      const postEngagementRates = Array.from(latestByPost.values()).map(
        (m) => m.engagementRate
      );

      // Compute average engagement rate across distinct posts
      const avgEngagementRate =
        postEngagementRates.length > 0
          ? postEngagementRates.reduce((sum, r) => sum + r, 0) / postEngagementRates.length
          : 0;

      // Create AccountMetric row
      await prisma.accountMetric.create({
        data: {
          accountId: account.id,
          followers: account.followerCount,
          following: account.followingCount,
          mediaCount: account.mediaCount,
          avgEngagementRate,
        },
      });
    }
  },
  { connection: redis as any }
);

syncAccountMetricsWorker.on('completed', (job: Job) => {
  console.log(`[sync-account-metrics] Job ${job.id} completed`);
});

syncAccountMetricsWorker.on('failed', (job: Job | undefined, err: Error) => {
  console.error(`[sync-account-metrics] Job ${job?.id} failed:`, err.message);
});

export default syncAccountMetricsWorker;
