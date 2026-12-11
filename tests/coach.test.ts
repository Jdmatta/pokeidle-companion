import { describe, expect, it } from 'vitest';
import { generateLiveCoach } from '../src/core/wiki/coach';

describe('Concise Live Coach', () => {
  it('keeps quickTips concise (max 2) for Lv 10 + VIP without long checklists', () => {
    const coach = generateLiveCoach({
      trainerLevel: 10,
      hasVip: true,
      xpPerHour: 12000,
      seasonalType: 'WATER',
      activePokemonTypes: ['FIRE'],
      now: new Date('2026-12-11T15:00:00.000Z')
    });

    expect(coach.quickTips.length).toBeLessThanOrEqual(2);
    expect(coach.primaryAction.title.length).toBeGreaterThan(0);
    expect(coach.nextMilestone?.region).toBe('Outland');
    expect(coach.nextMilestone?.targetLevel).toBe(150);
  });

  it('prioritizes emergency alerts when disconnected or in Pokemon Center', () => {
    const dcCoach = generateLiveCoach({
      trainerLevel: 10,
      hasVip: true,
      disconnected: true
    });
    expect(dcCoach.primaryAction.severity).toBe('critical');
    expect(dcCoach.quickTips.length).toBeLessThanOrEqual(2);

    const centerCoach = generateLiveCoach({
      trainerLevel: 150,
      hasVip: false,
      inPokemonCenter: true
    });
    expect(centerCoach.primaryAction.severity).toBe('warn');
    expect(centerCoach.quickTips.length).toBeLessThanOrEqual(2);
  });

  it('adapts guidance across progression tiers (150, 500, 5000)', () => {
    const c150 = generateLiveCoach({ trainerLevel: 150, hasVip: true });
    expect(c150.primaryAction.detail).toContain('Outland');
    expect(c150.quickTips.length).toBeLessThanOrEqual(2);

    const c500 = generateLiveCoach({ trainerLevel: 500, hasVip: true });
    expect(c500.primaryAction.detail).toContain('Z-Move');
    expect(c500.quickTips.length).toBeLessThanOrEqual(2);

    const c5000 = generateLiveCoach({ trainerLevel: 5000, hasVip: true });
    expect(c5000.primaryAction.detail).toContain('Ovo Shiny');
    expect(c5000.quickTips.length).toBeLessThanOrEqual(2);
  });
});
