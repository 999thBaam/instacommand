import { Router, Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import prisma from '../lib/prisma';

const router = Router();

/**
 * GET /api/posts/:id
 * Get a single post with its account info and latest metric.
 * 404 if the post does not belong to the authenticated user.
 */
router.get('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const postId = req.params['id'] as string;

  const post = await prisma.post.findFirst({
    where: {
      id: postId,
      account: { userId },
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
        take: 1,
      },
    },
  });

  if (!post) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }

  const { metrics, ...rest } = post;
  res.json({ post: { ...rest, latestMetric: metrics[0] ?? null } });
});

/**
 * GET /api/posts/:id/metrics
 * Return the full metrics history for a post, oldest-first.
 * 404 if the post does not belong to the authenticated user.
 */
router.get('/:id/metrics', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const postId = req.params['id'] as string;

  // Verify ownership
  const post = await prisma.post.findFirst({
    where: {
      id: postId,
      account: { userId },
    },
    select: { id: true },
  });

  if (!post) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }

  const metrics = await prisma.postMetric.findMany({
    where: { postId: post.id },
    orderBy: { recordedAt: 'asc' },
  });

  res.json({ metrics });
});

export default router;
