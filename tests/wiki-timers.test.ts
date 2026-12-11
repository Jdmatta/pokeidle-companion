import { describe, expect, it } from 'vitest';
import { formatCountdown, getUpcomingResets } from '../src/core/wiki/timers';

describe('Wiki BRT Reset Timers', () => {
  it('computes exact remaining ms for 00:00 and 18:00 BRT daily resets', () => {
    // 2026-12-11 17:30:00 BRT = 2026-12-11 20:30:00 UTC (Friday)
    const now = new Date('2026-12-11T20:30:00.000Z');
    const resets = getUpcomingResets(now);

    const daily18 = resets.find((r) => r.id === 'daily-18');
    const passe00 = resets.find((r) => r.id === 'daily-00');
    const showdown = resets.find((r) => r.id === 'weekly-showdown');
    const saturday = resets.find((r) => r.id === 'weekly-saturday');
    const raid = resets.find((r) => r.id === 'weekly-raid');

    expect(daily18?.remainingMs).toBe(30 * 60 * 1000);
    expect(daily18?.isUrgent).toBe(true);
    expect(passe00?.remainingMs).toBe(6.5 * 3600 * 1000);
    expect(showdown?.remainingMs).toBeGreaterThan(0);
    expect(saturday?.remainingMs).toBeGreaterThan(0);
    expect(raid?.statusNote).toContain('Inscrição aberta');
  });

  it('rolls 18:00 BRT to next day after 18:00 passes', () => {
    // 2026-12-11 19:00:00 BRT = 2026-12-11 22:00:00 UTC
    const now = new Date('2026-12-11T22:00:00.000Z');
    const resets = getUpcomingResets(now);
    const daily18 = resets.find((r) => r.id === 'daily-18');
    expect(daily18?.remainingMs).toBe(23 * 3600 * 1000);
    expect(formatCountdown(daily18!.remainingMs)).toBe('23h 00m 00s');
  });
});
