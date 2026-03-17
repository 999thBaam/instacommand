import { Router, Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import prisma from '../lib/prisma';

const router = Router();

/** Resolve period query param to milliseconds. Defaults to 30 days. */
function periodMs(period?: string): number {
  switch (period) {
    case '7d':
      return 7 * 24 * 60 * 60 * 1000;
    case '90d':
      return 90 * 24 * 60 * 60 * 1000;
    case '30d':
    default:
      return 30 * 24 * 60 * 60 * 1000;
  }
}

/** Verify the account exists and belongs to the authenticated user. */
async function verifyAccountOwnership(
  accountId: string,
  userId: string
): Promise<boolean> {
  const account = await prisma.instagramAccount.findFirst({
    where: { id: accountId, userId },
    select: { id: true },
  });
  return account !== null;
}

/**
 * GET /api/analytics/:account_id/growth
 * Returns account metrics (followers, following, mediaCount, avgEngagementRate)
 * for the given period (7d | 30d | 90d, default 30d), ordered ascending.
 */
router.get('/:account_id/growth', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const accountId = req.params['account_id'] as string;
  const { period } = req.query as { period?: string };

  const owned = await verifyAccountOwnership(accountId, userId);
  if (!owned) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  const since = new Date(Date.now() - periodMs(period));

  const metrics = await prisma.accountMetric.findMany({
    where: {
      accountId,
      recordedAt: { gte: since },
    },
    orderBy: { recordedAt: 'asc' },
  });

  res.json({ metrics });
});

/**
 * GET /api/analytics/:account_id/engagement
 * Returns avgEngagementRate + recordedAt for the account, ordered ascending.
 * Same period filter as /growth.
 */
router.get('/:account_id/engagement', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const accountId = req.params['account_id'] as string;
  const { period } = req.query as { period?: string };

  const owned = await verifyAccountOwnership(accountId, userId);
  if (!owned) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  const since = new Date(Date.now() - periodMs(period));

  const metrics = await prisma.accountMetric.findMany({
    where: {
      accountId,
      recordedAt: { gte: since },
    },
    orderBy: { recordedAt: 'asc' },
    select: {
      avgEngagementRate: true,
      recordedAt: true,
    },
  });

  res.json({ metrics });
});

/**
 * GET /api/analytics/:account_id/best-times
 * Groups posts by (dayOfWeek, hour) of publishedAt and returns the average
 * of each post's latest engagementRate per slot.
 * Returns: { day: number, hour: number, avgEngagement: number }[]
 */
router.get('/:account_id/best-times', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const accountId = req.params['account_id'] as string;

  const owned = await verifyAccountOwnership(accountId, userId);
  if (!owned) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  const posts = await prisma.post.findMany({
    where: { accountId, isDeleted: false },
    select: {
      publishedAt: true,
      metrics: {
        orderBy: { recordedAt: 'desc' },
        take: 1,
        select: { engagementRate: true },
      },
    },
  });

  // Group by (day, hour) and collect engagement rates
  const slotMap = new Map<string, { day: number; hour: number; rates: number[] }>();

  for (const post of posts) {
    const latestMetric = post.metrics[0];
    if (!latestMetric) continue;

    const d = new Date(post.publishedAt);
    const day = d.getDay();   // 0 = Sunday … 6 = Saturday
    const hour = d.getHours();
    const key = `${day}:${hour}`;

    if (!slotMap.has(key)) {
      slotMap.set(key, { day, hour, rates: [] });
    }
    slotMap.get(key)!.rates.push(latestMetric.engagementRate);
  }

  const result = Array.from(slotMap.values())
    .map(({ day, hour, rates }) => ({
      day,
      hour,
      avgEngagement: rates.reduce((s, r) => s + r, 0) / rates.length,
    }))
    .sort((a, b) => b.avgEngagement - a.avgEngagement);

  res.json({ bestTimes: result });
});

/**
 * GET /api/analytics/:account_id/content-types
 * Groups posts by mediaType and returns engagement / reach averages and post count.
 * Returns: { type: string, avgEngagement: number, avgReach: number, postCount: number }[]
 */
router.get('/:account_id/content-types', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const accountId = req.params['account_id'] as string;

  const owned = await verifyAccountOwnership(accountId, userId);
  if (!owned) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  const posts = await prisma.post.findMany({
    where: { accountId, isDeleted: false },
    select: {
      mediaType: true,
      metrics: {
        orderBy: { recordedAt: 'desc' },
        take: 1,
        select: {
          engagementRate: true,
          reach: true,
        },
      },
    },
  });

  // Accumulate per mediaType
  const typeMap = new Map<
    string,
    { engagementSum: number; reachSum: number; postCount: number }
  >();

  for (const post of posts) {
    const latestMetric = post.metrics[0];
    if (!latestMetric) continue;

    const type = post.mediaType as string;
    if (!typeMap.has(type)) {
      typeMap.set(type, { engagementSum: 0, reachSum: 0, postCount: 0 });
    }
    const entry = typeMap.get(type)!;
    entry.engagementSum += latestMetric.engagementRate;
    entry.reachSum += latestMetric.reach;
    entry.postCount += 1;
  }

  const result = Array.from(typeMap.entries()).map(([type, { engagementSum, reachSum, postCount }]) => ({
    type,
    avgEngagement: postCount > 0 ? engagementSum / postCount : 0,
    avgReach: postCount > 0 ? reachSum / postCount : 0,
    postCount,
  }));

  res.json({ contentTypes: result });
});

export default router;
