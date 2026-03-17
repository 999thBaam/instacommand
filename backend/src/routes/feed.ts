import { Router, Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import prisma from '../lib/prisma';
import { parsePagination, paginatedResponse } from '../utils/pagination';
import { MediaType } from '../generated/prisma/client';

const router = Router();

/**
 * GET /api/feed
 * Unified feed of all posts across a user's connected accounts.
 * Query params:
 *   account_id  – filter to a specific account
 *   type        – filter by mediaType (reel | carousel | image)
 *   page, limit – pagination
 */
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { account_id, type } = req.query as {
    account_id?: string;
    type?: string;
  };
  const pagination = parsePagination(req.query);

  // Resolve the account IDs that belong to this user
  const userAccounts = await prisma.instagramAccount.findMany({
    where: { userId },
    select: { id: true },
  });
  const userAccountIds = userAccounts.map((a) => a.id);

  // Build the where clause
  const where: Record<string, unknown> = {
    isDeleted: false,
    accountId: account_id
      ? { in: userAccountIds.includes(account_id) ? [account_id] : [] }
      : { in: userAccountIds },
  };

  if (type) {
    where['mediaType'] = type as MediaType;
  }

  const [posts, total] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: { publishedAt: 'desc' },
      skip: pagination.skip,
      take: pagination.limit,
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
    }),
    prisma.post.count({ where }),
  ]);

  // Flatten the latest metric
  const data = posts.map(({ metrics, ...post }) => ({
    ...post,
    latestMetric: metrics[0] ?? null,
  }));

  res.json(paginatedResponse(data, total, pagination));
});

export default router;
