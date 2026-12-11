import {
  LiveBonusKind,
  LiveBonusSnapshot,
  LiveOfficialChannel,
  LivePlatform,
  LivePlatformSnapshot
} from '../types';

export const LIVE_BONUS_KINDS: ReadonlyArray<{
  kind: LiveBonusKind;
  label: string;
}> = [
  { kind: 'xp', label: 'XP' },
  { kind: 'captura', label: 'Captura' },
  { kind: 'shiny', label: 'Shiny' }
];

export const DEFAULT_REWARD_COSTS: Record<LivePlatform, Record<LiveBonusKind, number>> = {
  twitch: { xp: 300, captura: 500, shiny: 1000 },
  kick: { xp: 200, captura: 500, shiny: 1000 }
};

export const EXPIRY_ALERT_WINDOW_MS = 15 * 60 * 1000;

export interface RawServerLiveChannel {
  login?: string;
  slug?: string;
  nome?: string;
  aoVivo?: boolean;
  ativo?: boolean;
  espectadores?: number;
}

export interface RawServerLiveData {
  vinculado?: boolean;
  login?: string | null;
  pct?: number;
  bonus?: Partial<Record<string, number>>;
  recompensas?: Array<{ tipo?: string; custo?: number }>;
  oficiais?: RawServerLiveChannel[];
}

const SAFE_HANDLE_RE = /^[a-zA-Z0-9_-]{1,64}$/;

export function buildOfficialStreamUrl(platform: LivePlatform, rawHandle: string): string | null {
  const handle = rawHandle.trim();
  if (!SAFE_HANDLE_RE.test(handle)) return null;
  return platform === 'twitch'
    ? `https://www.twitch.tv/${encodeURIComponent(handle)}`
    : `https://kick.com/${encodeURIComponent(handle)}`;
}

export function isAllowedLiveStreamUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'www.twitch.tv' || host === 'twitch.tv' || host === 'kick.com' || host === 'www.kick.com';
  } catch {
    return false;
  }
}

export function parseLivePlatformSnapshot(
  platform: LivePlatform,
  raw: RawServerLiveData | null | undefined
): LivePlatformSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;

  const login =
    typeof raw.login === 'string' && raw.login.trim() ? raw.login.trim() : null;
  const linked = Boolean(raw.vinculado ?? Boolean(login));
  const bonusPct =
    typeof raw.pct === 'number' && Number.isFinite(raw.pct) && raw.pct > 0 ? raw.pct : 15;

  const bonusExpiresAt: Record<LiveBonusKind, number> = {
    xp: Math.max(0, Number(raw.bonus?.xp) || 0),
    captura: Math.max(0, Number(raw.bonus?.captura) || 0),
    shiny: Math.max(0, Number(raw.bonus?.shiny) || 0)
  };

  const rewardCosts: Record<LiveBonusKind, number> = { ...DEFAULT_REWARD_COSTS[platform] };
  for (const r of raw.recompensas ?? []) {
    if (
      r &&
      (r.tipo === 'xp' || r.tipo === 'captura' || r.tipo === 'shiny') &&
      typeof r.custo === 'number' &&
      r.custo > 0
    ) {
      rewardCosts[r.tipo] = Math.floor(r.custo);
    }
  }

  const officials: LiveOfficialChannel[] = [];
  for (const c of raw.oficiais ?? []) {
    if (!c || typeof c !== 'object') continue;
    const handle = String(platform === 'twitch' ? c.login ?? c.slug ?? '' : c.slug ?? c.login ?? '').trim();
    const url = buildOfficialStreamUrl(platform, handle);
    if (!url) continue;
    officials.push({
      platform,
      handle,
      name: String(c.nome || handle).trim(),
      isLive: Boolean(c.aoVivo),
      pointsActive: Boolean(c.ativo),
      viewers: Math.max(0, Math.floor(Number(c.espectadores) || 0)),
      url
    });
  }

  officials.sort(
    (a, b) =>
      Number(b.isLive) - Number(a.isLive) ||
      Number(b.pointsActive) - Number(a.pointsActive) ||
      b.viewers - a.viewers
  );

  return {
    platform,
    linked,
    login,
    bonusPct,
    bonusExpiresAt,
    rewardCosts,
    officials
  };
}

export interface ExpiringLiveBonusAlert {
  key: string;
  platform: LivePlatform;
  kind: LiveBonusKind;
  expiresAt: number;
  remainingMs: number;
}

export interface ActiveLiveBonusSummary {
  multipliers: Record<LiveBonusKind, number>;
  activeCount: number;
  liveChannelsCount: number;
  expiringSoon: ExpiringLiveBonusAlert[];
}

export function getActiveLiveBonusSummary(
  snapshot: LiveBonusSnapshot | null | undefined,
  nowMs: number = Date.now()
): ActiveLiveBonusSummary {
  const multipliers: Record<LiveBonusKind, number> = { xp: 1, captura: 1, shiny: 1 };
  let activeCount = 0;
  let liveChannelsCount = 0;
  const expiringSoon: ExpiringLiveBonusAlert[] = [];

  const platforms = [snapshot?.twitch, snapshot?.kick].filter(
    (p): p is LivePlatformSnapshot => Boolean(p)
  );

  for (const plat of platforms) {
    liveChannelsCount += plat.officials.filter((c) => c.isLive && c.pointsActive).length;
    const mult = 1 + plat.bonusPct / 100;

    for (const { kind } of LIVE_BONUS_KINDS) {
      const expiresAt = plat.bonusExpiresAt[kind] || 0;
      const remainingMs = expiresAt - nowMs;
      if (remainingMs > 0) {
        activeCount += 1;
        multipliers[kind] = Number((multipliers[kind] * mult).toFixed(4));
        if (remainingMs <= EXPIRY_ALERT_WINDOW_MS) {
          expiringSoon.push({
            key: `${plat.platform}:${kind}:${expiresAt}`,
            platform: plat.platform,
            kind,
            expiresAt,
            remainingMs
          });
        }
      }
    }
  }

  return {
    multipliers,
    activeCount,
    liveChannelsCount,
    expiringSoon
  };
}

export interface PointsFarmingPlan {
  platform: LivePlatform;
  kind: LiveBonusKind;
  packageHours: 1 | 3 | 5 | 10;
  totalPointsNeeded: number;
  pointsPerHour: number;
  estimatedMinutes: number;
  estimatedHours: number;
}

/**
 * Exact Wiki points-per-hour rates:
 * - Twitch: +10 pts / 5 min (120/h) + optional +50 chest / ~15 min (+200/h = 320/h)
 * - Kick:   +10 pts / 5 min (120/h), subscriber 2x (240/h)
 * - Packages (3h, 5h, 10h) cost unit price * hours with no discount.
 */
export function calculatePointsFarmingPlan(input: {
  platform: LivePlatform;
  kind: LiveBonusKind;
  packageHours: 1 | 3 | 5 | 10;
  includeTwitchChest?: boolean;
  isKickSubscriber?: boolean;
}): PointsFarmingPlan {
  const unitCost = DEFAULT_REWARD_COSTS[input.platform][input.kind];
  const totalPointsNeeded = unitCost * input.packageHours;

  const pointsPerHour =
    input.platform === 'twitch'
      ? 120 + (input.includeTwitchChest !== false ? 200 : 0)
      : input.isKickSubscriber
        ? 240
        : 120;

  const estimatedHours = Number((totalPointsNeeded / pointsPerHour).toFixed(2));
  const estimatedMinutes = Math.ceil((totalPointsNeeded / pointsPerHour) * 60);

  return {
    platform: input.platform,
    kind: input.kind,
    packageHours: input.packageHours,
    totalPointsNeeded,
    pointsPerHour,
    estimatedMinutes,
    estimatedHours
  };
}
