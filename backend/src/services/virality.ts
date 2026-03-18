import prisma from '../lib/prisma';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SignalScores {
  reachRatio: number | null;
  engagementRate: number | null;
  saveRate: number | null;
  shareRate: number | null;
  acceleration: number | null;
}

// ─── normalizeSignal ──────────────────────────────────────────────────────────

/**
 * Normalize a signal value against the account's rolling median.
 * Returns min(100, (value / median) * 50).
 * Median of 50 → score of 50. Double (100) → score of 100, capped.
 * Returns null if median is 0 (can't normalize).
 */
export function normalizeSignal(value: number, median: number): number | null {
  if (median === 0) return null;
  return Math.min(100, (value / median) * 50);
}

// ─── computeWeightedScore ─────────────────────────────────────────────────────

/**
 * Compute a weighted virality score from normalized signal scores.
 * Default weights: reach 0.25, engagement 0.25, save 0.20, share 0.15, acceleration 0.15
 * If acceleration is null (post <12h old), redistribute its weight across the remaining 4 signals:
 *   reach 0.29, engagement 0.29, save 0.24, share 0.18
 * Null signals are skipped entirely. Result is clamped 0–100.
 */
export function computeWeightedScore(signals: SignalScores): number {
  const useAcceleration = signals.acceleration !== null;

  const weights = useAcceleration
    ? {
        reachRatio: 0.25,
        engagementRate: 0.25,
        saveRate: 0.20,
        shareRate: 0.15,
        acceleration: 0.15,
      }
    : {
        reachRatio: 0.29,
        engagementRate: 0.29,
        saveRate: 0.24,
        shareRate: 0.18,
        acceleration: 0,
      };

  let score = 0;

  const entries: Array<[keyof SignalScores, number]> = [
    ['reachRatio', weights.reachRatio],
    ['engagementRate', weights.engagementRate],
    ['saveRate', weights.saveRate],
    ['shareRate', weights.shareRate],
    ['acceleration', weights.acceleration],
  ];

  for (const [key, weight] of entries) {
    const val = signals[key];
    if (val !== null && weight > 0) {
      score += val * weight;
    }
  }

  return Math.min(100, Math.max(0, score));
}

// ─── computeViralityScore ─────────────────────────────────────────────────────

/**
 * Compute a full virality score for a post given current metrics.
 *
 * Steps:
 * 1. Get account's 30-day rolling medians for each signal.
 * 2. Compute acceleration from post_metrics in last 12h (last-6h vs prev-6h engagement sums).
 * 3. Normalize each signal against its median.
 * 4. Return weighted score.
 */
export async function computeViralityScore(
  postId: string,
  accountId: string,
  currentMetrics: {
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    reach: number;
    impressions: number;
  },
  followerCount: number
): Promise<number> {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const twelveHoursAgo = new Date(now.getTime() - 12 * 60 * 60 * 1000);
  const sixHoursAgo = new Date(now.getTime() - 6 * 60 * 60 * 1000);

  // ── 30-day rolling medians ─────────────────────────────────────────────────
  // Get distinct posts with their latest metric in the last 30 days
  const recentPostMetrics = await prisma.postMetric.findMany({
    where: {
      post: { accountId },
      recordedAt: { gte: thirtyDaysAgo },
    },
    select: {
      postId: true,
      likes: true,
      comments: true,
      shares: true,
      saves: true,
      reach: true,
      impressions: true,
      engagementRate: true,
      recordedAt: true,
    },
    orderBy: { recordedAt: 'desc' },
  });

  // Keep only the latest metric per post
  const latestByPost = new Map<string, typeof recentPostMetrics[0]>();
  for (const metric of recentPostMetrics) {
    if (!latestByPost.has(metric.postId)) {
      latestByPost.set(metric.postId, metric);
    }
  }

  const historicalMetrics = Array.from(latestByPost.values());

  // Helper: compute median of a numeric array
  function median(values: number[]): number {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  }

  // Compute medians for each signal
  // reach ratio = reach / followerCount
  const reachRatios = historicalMetrics.map((m) =>
    followerCount > 0 ? m.reach / followerCount : 0
  );
  const engagementRates = historicalMetrics.map((m) => m.engagementRate);
  const saveRates = historicalMetrics.map((m) =>
    m.reach > 0 ? m.saves / m.reach : 0
  );
  const shareRates = historicalMetrics.map((m) =>
    m.reach > 0 ? m.shares / m.reach : 0
  );

  const medianReachRatio = median(reachRatios);
  const medianEngagementRate = median(engagementRates);
  const medianSaveRate = median(saveRates);
  const medianShareRate = median(shareRates);

  // ── Acceleration: last-6h vs prev-6h engagement sums ──────────────────────
  const recentPostMetrics12h = await prisma.postMetric.findMany({
    where: {
      postId,
      recordedAt: { gte: twelveHoursAgo },
    },
    select: {
      likes: true,
      comments: true,
      recordedAt: true,
    },
    orderBy: { recordedAt: 'asc' },
  });

  let accelerationScore: number | null = null;

  if (recentPostMetrics12h.length > 0) {
    const last6h = recentPostMetrics12h.filter(
      (m) => m.recordedAt >= sixHoursAgo
    );
    const prev6h = recentPostMetrics12h.filter(
      (m) => m.recordedAt < sixHoursAgo
    );

    const sumEngagement = (rows: typeof recentPostMetrics12h) =>
      rows.reduce((acc, m) => acc + m.likes + m.comments, 0);

    const lastSum = sumEngagement(last6h);
    const prevSum = sumEngagement(prev6h);

    if (prevSum === 0 && lastSum > 0) {
      accelerationScore = 100;
    } else if (prevSum === 0 && lastSum === 0) {
      accelerationScore = 0;
    } else {
      // Normalize acceleration: ratio of (lastSum / prevSum) capped at 100
      accelerationScore = Math.min(100, (lastSum / prevSum) * 50);
    }
  }
  // If no 12h metrics exist, acceleration stays null (post is too new)

  // ── Current signal values ──────────────────────────────────────────────────
  const currentReachRatio =
    followerCount > 0 ? currentMetrics.reach / followerCount : 0;
  const currentEngagementRate =
    currentMetrics.reach > 0
      ? (currentMetrics.likes + currentMetrics.comments) / currentMetrics.reach
      : 0;
  const currentSaveRate =
    currentMetrics.reach > 0 ? currentMetrics.saves / currentMetrics.reach : 0;
  const currentShareRate =
    currentMetrics.reach > 0
      ? currentMetrics.shares / currentMetrics.reach
      : 0;

  // ── Normalize each signal ──────────────────────────────────────────────────
  const signals: SignalScores = {
    reachRatio: normalizeSignal(currentReachRatio, medianReachRatio),
    engagementRate: normalizeSignal(currentEngagementRate, medianEngagementRate),
    saveRate: normalizeSignal(currentSaveRate, medianSaveRate),
    shareRate: normalizeSignal(currentShareRate, medianShareRate),
    acceleration: accelerationScore,
  };

  return computeWeightedScore(signals);
}
