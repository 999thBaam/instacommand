import { Worker, Job } from 'bullmq';
import { redis } from '../lib/redis';
import prisma from '../lib/prisma';

// ─── Worker ───────────────────────────────────────────────────────────────────

export const dataRetentionWorker = new Worker(
  'data-retention',
  async (_job: Job) => {
    const now = new Date();

    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

    // ── 90+ day old metrics: keep only the most recent snapshot per post ───

    const veryOldMetrics = await prisma.postMetric.findMany({
      where: {
        recordedAt: { lt: ninetyDaysAgo },
      },
      select: {
        id: true,
        postId: true,
        recordedAt: true,
      },
      orderBy: { recordedAt: 'desc' },
    });

    // Group by postId, keep the most recent (first in desc order)
    const latestPerPost = new Map<string, string>(); // postId -> metricId to keep
    const toDeleteVeryOld: string[] = [];

    for (const metric of veryOldMetrics) {
      if (!latestPerPost.has(metric.postId)) {
        latestPerPost.set(metric.postId, metric.id);
      } else {
        toDeleteVeryOld.push(metric.id);
      }
    }

    if (toDeleteVeryOld.length > 0) {
      await prisma.postMetric.deleteMany({
        where: { id: { in: toDeleteVeryOld } },
      });
      console.log(`[data-retention] Deleted ${toDeleteVeryOld.length} metrics older than 90 days (kept latest per post)`);
    }

    // ── 7–90 day old metrics: keep only last snapshot per day per post ─────

    const midAgeMetrics = await prisma.postMetric.findMany({
      where: {
        recordedAt: {
          gte: ninetyDaysAgo,
          lt: sevenDaysAgo,
        },
      },
      select: {
        id: true,
        postId: true,
        recordedAt: true,
      },
      orderBy: { recordedAt: 'desc' },
    });

    // Group by postId + date (YYYY-MM-DD), keep the latest recordedAt in each group
    const latestPerPostDay = new Map<string, string>(); // "postId:date" -> metricId to keep
    const toDeleteMidAge: string[] = [];

    for (const metric of midAgeMetrics) {
      const dateStr = metric.recordedAt.toISOString().slice(0, 10); // YYYY-MM-DD
      const key = `${metric.postId}:${dateStr}`;

      if (!latestPerPostDay.has(key)) {
        // First seen for this post+day (desc order means this is the latest)
        latestPerPostDay.set(key, metric.id);
      } else {
        toDeleteMidAge.push(metric.id);
      }
    }

    if (toDeleteMidAge.length > 0) {
      await prisma.postMetric.deleteMany({
        where: { id: { in: toDeleteMidAge } },
      });
      console.log(`[data-retention] Deleted ${toDeleteMidAge.length} mid-age metrics (kept last snapshot per day)`);
    }

    console.log('[data-retention] Cleanup complete');
  },
  { connection: redis as any }
);

dataRetentionWorker.on('completed', (job: Job) => {
  console.log(`[data-retention] Job ${job.id} completed`);
});

dataRetentionWorker.on('failed', (job: Job | undefined, err: Error) => {
  console.error(`[data-retention] Job ${job?.id} failed:`, err.message);
});

export default dataRetentionWorker;
