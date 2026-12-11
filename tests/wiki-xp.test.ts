import { describe, expect, it } from 'vitest';
import {
  canEnterBattle,
  combineXpMultipliers,
  getNextRegionMilestone,
  xpForLevel,
  xpTotal
} from '../src/core/wiki/xp';

describe('Wiki XP & Levels', () => {
  it('matches exact Wiki XP curve milestones', () => {
    expect(xpTotal(1)).toBe(0);
    expect(xpTotal(10)).toBe(9300);
    expect(xpForLevel(10)).toBe(2900);
    expect(xpTotal(25)).toBe(204800);
    expect(xpTotal(50)).toBe(1847300);
    expect(xpTotal(100)).toBe(15694800);
    expect(xpTotal(1000)).toBe(16566949800);
  });

  it('multiplies XP boosts instead of summing (VIP + XP Boost = 2.25x)', () => {
    expect(combineXpMultipliers([1.5, 1.5])).toBeCloseTo(2.25, 5);
    expect(combineXpMultipliers([1.5, 1.5, 1.1])).toBeCloseTo(2.475, 5);
  });

  it('enforces trainer + 5 level limit with starter exception', () => {
    expect(canEnterBattle(55, 60)).toBe(true);
    expect(canEnterBattle(54, 60)).toBe(false);
    expect(canEnterBattle(10, 50, true)).toBe(true);
  });

  it('computes next region milestone and ETA for Lv 10', () => {
    const milestone = getNextRegionMilestone(10, 50000);
    expect(milestone).not.toBeNull();
    expect(milestone!.region).toBe('Outland');
    expect(milestone!.targetLevel).toBe(150);
    expect(milestone!.xpRemaining).toBe(xpTotal(150) - xpTotal(10));
    expect(milestone!.etaHours).toBeGreaterThan(0);
  });
});
