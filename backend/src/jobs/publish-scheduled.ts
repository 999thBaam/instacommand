import { Worker, Job } from 'bullmq';
import { redis } from '../lib/redis';
import prisma from '../lib/prisma';
import { publishPost } from '../services/publisher';
import { ScheduledPostStatus } from '../generated/prisma/client';

// ─── Worker ───────────────────────────────────────────────────────────────────

export const publishScheduledWorker = new Worker(
  'publish-scheduled',
  async (_job: Job) => {
    const now = new Date();

    // Find all pending posts due for publishing
    const duePosts = await prisma.scheduledPost.findMany({
      where: {
        status: ScheduledPostStatus.pending,
        scheduledFor: { lte: now },
      },
      select: { id: true },
    });

    if (duePosts.length === 0) {
      return;
    }

    console.log(`[publish-scheduled] Found ${duePosts.length} post(s) to publish`);

    // Publish each post (sequentially to avoid rate limiting)
    for (const post of duePosts) {
      await publishPost(post.id);
    }
  },
  { connection: redis as any }
);

publishScheduledWorker.on('completed', (job: Job) => {
  console.log(`[publish-scheduled] Job ${job.id} completed`);
});

publishScheduledWorker.on('failed', (job: Job | undefined, err: Error) => {
  console.error(`[publish-scheduled] Job ${job?.id} failed:`, err.message);
});

export default publishScheduledWorker;
