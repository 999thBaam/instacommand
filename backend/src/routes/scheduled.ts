import { Router, Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import prisma from '../lib/prisma';
import { MediaType, ScheduledPostStatus } from '../generated/prisma/client';

const router = Router();

// ─── GET / ────────────────────────────────────────────────────────────────────

/**
 * GET /api/scheduled
 * List the user's scheduled posts with optional filters.
 * Query params: account_id, status, date_from, date_to, page, limit
 */
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const {
    account_id,
    status,
    date_from,
    date_to,
    page = '1',
    limit = '20',
  } = req.query as Record<string, string>;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  // Build filter
  const where: Record<string, unknown> = { userId };

  if (account_id) {
    where['accountId'] = account_id;
  }

  if (status && Object.values(ScheduledPostStatus).includes(status as ScheduledPostStatus)) {
    where['status'] = status as ScheduledPostStatus;
  }

  if (date_from || date_to) {
    const scheduledFor: Record<string, Date> = {};
    if (date_from) scheduledFor['gte'] = new Date(date_from);
    if (date_to) scheduledFor['lte'] = new Date(date_to);
    where['scheduledFor'] = scheduledFor;
  }

  const [total, posts] = await Promise.all([
    prisma.scheduledPost.count({ where }),
    prisma.scheduledPost.findMany({
      where,
      include: {
        account: {
          select: { username: true, profilePicUrl: true },
        },
      },
      orderBy: { scheduledFor: 'asc' },
      skip,
      take: limitNum,
    }),
  ]);

  res.json({
    posts,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

// ─── POST / ───────────────────────────────────────────────────────────────────

/**
 * POST /api/scheduled
 * Create a new scheduled post.
 * Body: { account_id, caption?, media_type, media_urls, scheduled_for }
 */
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { account_id, caption, media_type, media_urls, scheduled_for } = req.body as {
    account_id?: string;
    caption?: string;
    media_type?: string;
    media_urls?: string[];
    scheduled_for?: string;
  };

  // Validate required fields
  if (!account_id || !media_type || !media_urls || !scheduled_for) {
    res.status(400).json({ error: 'account_id, media_type, media_urls, and scheduled_for are required' });
    return;
  }

  if (!Object.values(MediaType).includes(media_type as MediaType)) {
    res.status(400).json({ error: 'Invalid media_type. Must be image, reel, or carousel' });
    return;
  }

  const scheduledForDate = new Date(scheduled_for);
  if (isNaN(scheduledForDate.getTime())) {
    res.status(400).json({ error: 'Invalid scheduled_for date' });
    return;
  }

  // Verify account ownership
  const account = await prisma.instagramAccount.findFirst({
    where: { id: account_id, userId },
    select: { id: true },
  });

  if (!account) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  // Check overlap: another pending/draft post within 30 minutes on same account
  const thirtyMinMs = 30 * 60 * 1000;
  const windowStart = new Date(scheduledForDate.getTime() - thirtyMinMs);
  const windowEnd = new Date(scheduledForDate.getTime() + thirtyMinMs);

  const overlap = await prisma.scheduledPost.findFirst({
    where: {
      accountId: account_id,
      status: { in: [ScheduledPostStatus.pending, ScheduledPostStatus.draft] },
      scheduledFor: { gte: windowStart, lte: windowEnd },
    },
    select: { id: true, scheduledFor: true },
  });

  const post = await prisma.scheduledPost.create({
    data: {
      accountId: account_id,
      userId,
      mediaType: media_type as MediaType,
      caption: caption ?? null,
      mediaUrls: media_urls,
      scheduledFor: scheduledForDate,
      status: ScheduledPostStatus.pending,
    },
    include: {
      account: {
        select: { username: true, profilePicUrl: true },
      },
    },
  });

  if (overlap) {
    res.status(201).json({
      post,
      warning: `Another post is scheduled within 30 minutes (id: ${overlap.id})`,
    });
    return;
  }

  res.status(201).json({ post });
});

// ─── PATCH /:id ───────────────────────────────────────────────────────────────

/**
 * PATCH /api/scheduled/:id
 * Update caption, scheduledFor, or status.
 * 404 if post not owned by the user.
 */
router.patch('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const id = req.params['id'] as string;
  const { caption, scheduled_for, status } = req.body as {
    caption?: string;
    scheduled_for?: string;
    status?: string;
  };

  const existing = await prisma.scheduledPost.findFirst({
    where: { id, userId },
    select: { id: true },
  });

  if (!existing) {
    res.status(404).json({ error: 'Scheduled post not found' });
    return;
  }

  const updateData: Record<string, unknown> = {};

  if (caption !== undefined) updateData['caption'] = caption;

  if (scheduled_for !== undefined) {
    const d = new Date(scheduled_for);
    if (isNaN(d.getTime())) {
      res.status(400).json({ error: 'Invalid scheduled_for date' });
      return;
    }
    updateData['scheduledFor'] = d;
  }

  if (status !== undefined) {
    if (!Object.values(ScheduledPostStatus).includes(status as ScheduledPostStatus)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    updateData['status'] = status as ScheduledPostStatus;
  }

  const updated = await prisma.scheduledPost.update({
    where: { id: existing.id },
    data: updateData,
    include: {
      account: {
        select: { username: true, profilePicUrl: true },
      },
    },
  });

  res.json({ post: updated });
});

// ─── DELETE /:id ──────────────────────────────────────────────────────────────

/**
 * DELETE /api/scheduled/:id
 * Delete a scheduled post.
 * 404 if post not owned by the user.
 */
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const id = req.params['id'] as string;

  const existing = await prisma.scheduledPost.findFirst({
    where: { id, userId },
    select: { id: true },
  });

  if (!existing) {
    res.status(404).json({ error: 'Scheduled post not found' });
    return;
  }

  await prisma.scheduledPost.delete({ where: { id: existing.id } });

  res.json({ ok: true });
});

export default router;
