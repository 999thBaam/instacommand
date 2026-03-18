import { Router, Response } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import prisma from '../lib/prisma';
import { syncPostMetricsQueue } from '../lib/queue';

const router = Router();

/**
 * GET /api/accounts
 * List all Instagram accounts for the authenticated user, ordered by username.
 */
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;

  const accounts = await prisma.instagramAccount.findMany({
    where: { userId },
    orderBy: { username: 'asc' },
  });

  res.json({ accounts });
});

/**
 * GET /api/accounts/:id
 * Get a single account plus its latest AccountMetric. 404 if not found or not owned.
 */
router.get('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const id = req.params['id'] as string;

  const account = await prisma.instagramAccount.findFirst({
    where: { id, userId },
    include: {
      accountMetrics: {
        orderBy: { recordedAt: 'desc' },
        take: 1,
      },
    },
  });

  if (!account) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  const { accountMetrics, ...rest } = account;
  const latestMetric = accountMetrics[0] ?? null;
  res.json({ account: { ...rest, latestMetric } });
});

/**
 * PATCH /api/accounts/:id
 * Update the niche for an account. 404 if not owned.
 */
router.patch('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const id = req.params['id'] as string;
  const { niche } = req.body as { niche?: string };

  const existing = await prisma.instagramAccount.findFirst({
    where: { id, userId },
    select: { id: true },
  });

  if (!existing) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  const updated = await prisma.instagramAccount.update({
    where: { id: existing.id },
    data: { niche: niche ?? null },
  });

  res.json({ account: updated });
});

/**
 * DELETE /api/accounts/:id
 * Delete an account. 404 if not owned.
 */
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const id = req.params['id'] as string;

  const existing = await prisma.instagramAccount.findFirst({
    where: { id, userId },
    select: { id: true },
  });

  if (!existing) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  await prisma.instagramAccount.delete({ where: { id: existing.id } });

  res.json({ ok: true });
});

/**
 * POST /api/accounts/:id/sync
 * Queue a sync job for the account's post metrics.
 */
router.post('/:id/sync', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const id = req.params['id'] as string;

  const existing = await prisma.instagramAccount.findFirst({
    where: { id, userId },
    select: { id: true },
  });

  if (!existing) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  await syncPostMetricsQueue.add('sync', { accountId: existing.id });

  res.json({ ok: true, message: 'Sync queued' });
});

export default router;
