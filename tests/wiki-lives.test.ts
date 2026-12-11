import { describe, expect, it } from 'vitest';
import {
  buildOfficialStreamUrl,
  calculatePointsFarmingPlan,
  getActiveLiveBonusSummary,
  isAllowedLiveStreamUrl,
  parseLivePlatformSnapshot
} from '../src/core/wiki/lives';

describe('Twitch & Kick Live Bonus Parser, Security & Points Planner', () => {
  it('validates handles and restricts live URLs strictly to official Twitch/Kick HTTPS hosts', () => {
    expect(buildOfficialStreamUrl('twitch', 'streamer_ok')).toBe('https://www.twitch.tv/streamer_ok');
    expect(buildOfficialStreamUrl('kick', 'canal-oficial')).toBe('https://kick.com/canal-oficial');
    expect(buildOfficialStreamUrl('twitch', '../evil?x=1')).toBeNull();
    expect(isAllowedLiveStreamUrl('https://www.twitch.tv/ash')).toBe(true);
    expect(isAllowedLiveStreamUrl('https://kick.com/ash')).toBe(true);
    expect(isAllowedLiveStreamUrl('http://twitch.tv/ash')).toBe(false);
    expect(isAllowedLiveStreamUrl('https://evil.com/twitch.tv')).toBe(false);
  });

  it('parses e.twitch and e.kick payloads, sorts live channels first, and computes combined multipliers + 15m alerts', () => {
    const now = 1_700_000_000_000;
    const tw = parseLivePlatformSnapshot('twitch', {
      vinculado: true,
      login: 'treinador_tw',
      pct: 15,
      bonus: {
        xp: now + 10 * 60_000, // 10 min left -> expiringSoon!
        captura: now + 45 * 60_000,
        shiny: 0
      },
      oficiais: [
        { login: 'offline_guy', nome: 'Offline', aoVivo: false, ativo: true, espectadores: 0 },
        { login: 'live_small', nome: 'Live Small', aoVivo: true, ativo: true, espectadores: 20 },
        { login: 'live_big', nome: 'Live Big', aoVivo: true, ativo: true, espectadores: 180 }
      ]
    });

    const kk = parseLivePlatformSnapshot('kick', {
      vinculado: true,
      login: 'treinador_kk',
      pct: 15,
      bonus: {
        xp: now + 55 * 60_000,
        captura: 0,
        shiny: 0
      },
      oficiais: [
        { slug: 'kick_pro', nome: 'Kick Pro', aoVivo: true, ativo: true, espectadores: 75 }
      ]
    });

    expect(tw?.officials[0].handle).toBe('live_big');
    expect(tw?.officials[1].handle).toBe('live_small');
    expect(kk?.officials[0].url).toBe('https://kick.com/kick_pro');

    const summary = getActiveLiveBonusSummary({ twitch: tw, kick: kk }, now);
    // Twitch +15% * Kick +15% = 1.3225x XP
    expect(summary.multipliers.xp).toBeCloseTo(1.3225, 4);
    expect(summary.multipliers.captura).toBeCloseTo(1.15, 4);
    expect(summary.multipliers.shiny).toBe(1);
    expect(summary.activeCount).toBe(3);
    expect(summary.liveChannelsCount).toBe(3);
    expect(summary.expiringSoon).toHaveLength(1);
    expect(summary.expiringSoon[0]).toMatchObject({ platform: 'twitch', kind: 'xp' });
  });

  it('computes exact Wiki points & farming time for Twitch and Kick packages', () => {
    // Twitch XP 1h = 300 pts; with chest (320 pts/h) -> ~57 min
    const tw1h = calculatePointsFarmingPlan({
      platform: 'twitch',
      kind: 'xp',
      packageHours: 1,
      includeTwitchChest: true
    });
    expect(tw1h.totalPointsNeeded).toBe(300);
    expect(tw1h.pointsPerHour).toBe(320);
    expect(tw1h.estimatedMinutes).toBe(57);

    // Kick XP 3h = 600 pts; normal viewer 120 pts/h -> 5h; subscriber 240 pts/h -> 2.5h
    const kk3h = calculatePointsFarmingPlan({
      platform: 'kick',
      kind: 'xp',
      packageHours: 3,
      isKickSubscriber: false
    });
    expect(kk3h.totalPointsNeeded).toBe(600);
    expect(kk3h.estimatedHours).toBe(5);

    const kk3hSub = calculatePointsFarmingPlan({
      platform: 'kick',
      kind: 'xp',
      packageHours: 3,
      isKickSubscriber: true
    });
    expect(kk3hSub.estimatedHours).toBe(2.5);
  });
});
