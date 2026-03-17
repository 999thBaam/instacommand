import { Router, Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import prisma from '../lib/prisma';
import { parsePagination, paginatedResponse } from '../utils/pagination';
import { env } from '../config/env';
import { MediaType } from '../generated/prisma/client';

const router = Router();

/**
 * GET /api/virality/leaderboard
 * Posts ranked by their latest virality score (desc).
 * Query params:
 *   account_id  – filter to a specific account
 *   type        – filter by mediaType
 *   date_from   – ISO date string, lower bound on publishedAt
 *   date_to     – ISO date string, upper bound on publishedAt
 *   page, limit – pagination
 */
router.get('/leaderboard', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { account_id, type, date_from, date_to } = req.query as {
    account_id?: string;
    type?: string;
    date_from?: string;
    date_to?: string;
  };
  const pagination = parsePagination(req.query);

  // Resolve the user's account IDs
  const userAccounts = await prisma.instagramAccount.findMany({
    where: { userId },
    select: { id: true },
  });
  const userAccountIds = userAccounts.map((a) => a.id);

  const where: Record<string, unknown> = {
    isDeleted: false,
    accountId: account_id
      ? { in: userAccountIds.includes(account_id) ? [account_id] : [] }
      : { in: userAccountIds },
  };

  if (type) {
    where['mediaType'] = type as MediaType;
  }

  if (date_from || date_to) {
    const publishedAt: Record<string, Date> = {};
    if (date_from) publishedAt['gte'] = new Date(date_from);
    if (date_to) publishedAt['lte'] = new Date(date_to);
    where['publishedAt'] = publishedAt;
  }

  const posts = await prisma.post.findMany({
    where,
    include: {
      account: {
        select: {
          username: true,
          profilePicUrl: true,
          followerCount: true,
        },
      },
      metrics: {
        orderBy: { recordedAt: 'desc' },
        take: 1,
      },
    },
  });

  // Sort by latest virality score descending in application code
  const sorted = posts
    .map(({ metrics, ...post }) => ({
      ...post,
      latestMetric: metrics[0] ?? null,
    }))
    .sort((a, b) => {
      const scoreA = a.latestMetric?.viralityScore ?? 0;
      const scoreB = b.latestMetric?.viralityScore ?? 0;
      return scoreB - scoreA;
    });

  const total = sorted.length;
  const paginated = sorted.slice(pagination.skip, pagination.skip + pagination.limit);

  res.json(paginatedResponse(paginated, total, pagination));
});

/**
 * GET /api/virality/trending
 * Posts from the last 7 days whose engagement accelerated over the last 6 hours
 * relative to the previous 6-hour window by more than TRENDING_THRESHOLD percent.
 */
router.get('/trending', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;

  const userAccounts = await prisma.instagramAccount.findMany({
    where: { userId },
    select: { id: true },
  });
  const userAccountIds = userAccounts.map((a) => a.id);

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const posts = await prisma.post.findMany({
    where: {
      isDeleted: false,
      accountId: { in: userAccountIds },
      publishedAt: { gte: sevenDaysAgo },
    },
    include: {
      account: {
        select: {
          username: true,
          profilePicUrl: true,
          followerCount: true,
        },
      },
      metrics: {
        orderBy: { recordedAt: 'desc' },
        take: 12,
      },
    },
  });

  const now = Date.now();
  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  const threshold = env.TRENDING_THRESHOLD;

  const trending = posts
    .map(({ metrics, ...post }) => {
      // Metrics are already sorted desc by recordedAt
      const recent = metrics.filter(
        (m) => now - new Date(m.recordedAt).getTime() <= SIX_HOURS_MS
      );
      const previous = metrics.filter((m) => {
        const age = now - new Date(m.recordedAt).getTime();
        return age > SIX_HOURS_MS && age <= 2 * SIX_HOURS_MS;
      });

      if (recent.length === 0 || previous.length === 0) return null;

      const avgEngagement = (arr: typeof metrics) =>
        arr.reduce((sum, m) => sum + m.engagementRate, 0) / arr.length;

      const recentAvg = avgEngagement(recent);
      const prevAvg = avgEngagement(previous);

      if (prevAvg === 0) return null;

      const acceleration = ((recentAvg - prevAvg) / prevAvg) * 100;

      if (acceleration <= threshold) return null;

      return {
        ...post,
        latestMetric: metrics[0] ?? null,
        acceleration,
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  res.json({ posts: trending });
});

export default router;
