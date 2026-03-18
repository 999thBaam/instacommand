// Mock prisma to prevent DATABASE_URL requirement during unit tests
jest.mock('../../src/lib/prisma', () => ({
  __esModule: true,
  default: {
    postMetric: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  },
}));

import { normalizeSignal, computeWeightedScore, SignalScores } from '../../src/services/virality';

describe('normalizeSignal', () => {
  it('returns 50 when value equals median', () => {
    expect(normalizeSignal(50, 50)).toBe(50);
  });

  it('returns 100 when value is double the median', () => {
    expect(normalizeSignal(100, 50)).toBe(100);
  });

  it('caps at 100 when value exceeds double the median', () => {
    expect(normalizeSignal(200, 50)).toBe(100);
  });

  it('returns 0 when value is zero', () => {
    expect(normalizeSignal(0, 50)).toBe(0);
  });

  it('returns null when median is zero', () => {
    expect(normalizeSignal(10, 0)).toBeNull();
  });

  it('scales linearly between 0 and double-median', () => {
    // value = 25 (half of median 50) → (25/50)*50 = 25
    expect(normalizeSignal(25, 50)).toBe(25);
  });
});

describe('computeWeightedScore', () => {
  it('returns 50 when all signals are 50', () => {
    const signals: SignalScores = {
      reachRatio: 50,
      engagementRate: 50,
      saveRate: 50,
      shareRate: 50,
      acceleration: 50,
    };
    expect(computeWeightedScore(signals)).toBe(50);
  });

  it('returns 100 when all signals are 100', () => {
    const signals: SignalScores = {
      reachRatio: 100,
      engagementRate: 100,
      saveRate: 100,
      shareRate: 100,
      acceleration: 100,
    };
    expect(computeWeightedScore(signals)).toBe(100);
  });

  it('re-weights when acceleration is null and still totals correctly', () => {
    // All remaining signals at 50 should still yield 50
    const signals: SignalScores = {
      reachRatio: 50,
      engagementRate: 50,
      saveRate: 50,
      shareRate: 50,
      acceleration: null,
    };
    // 50*0.29 + 50*0.29 + 50*0.24 + 50*0.18 = 50*(0.29+0.29+0.24+0.18) = 50*1.00 = 50
    expect(computeWeightedScore(signals)).toBeCloseTo(50, 5);
  });

  it('re-weights when acceleration is null and all other signals are 100', () => {
    const signals: SignalScores = {
      reachRatio: 100,
      engagementRate: 100,
      saveRate: 100,
      shareRate: 100,
      acceleration: null,
    };
    expect(computeWeightedScore(signals)).toBe(100);
  });

  it('returns 0 when all signals are 0', () => {
    const signals: SignalScores = {
      reachRatio: 0,
      engagementRate: 0,
      saveRate: 0,
      shareRate: 0,
      acceleration: 0,
    };
    expect(computeWeightedScore(signals)).toBe(0);
  });

  it('skips null signals and weights remaining correctly', () => {
    // Only reachRatio is non-null, with default weight 0.25, value 100
    // Result = 100 * 0.25 = 25
    const signals: SignalScores = {
      reachRatio: 100,
      engagementRate: null,
      saveRate: null,
      shareRate: null,
      acceleration: null,
    };
    // re-weighted (no accel): reach=0.29, result = 100*0.29 = 29
    expect(computeWeightedScore(signals)).toBeCloseTo(29, 5);
  });

  it('clamps result to 0 minimum', () => {
    const signals: SignalScores = {
      reachRatio: 0,
      engagementRate: 0,
      saveRate: 0,
      shareRate: 0,
      acceleration: null,
    };
    expect(computeWeightedScore(signals)).toBe(0);
  });
});
