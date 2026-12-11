export interface RegionMilestone {
  region: string;
  targetLevel: number;
  xpRemaining: number;
  progressPct: number;
  etaHours: number | null;
}

export const REGIONS: ReadonlyArray<{ name: string; minLevel: number }> = [
  { name: 'Kanto', minLevel: 1 },
  { name: 'Outland', minLevel: 150 },
  { name: 'Johto', minLevel: 200 },
  { name: 'Hoenn', minLevel: 500 },
  { name: 'Sinnoh', minLevel: 1000 },
  { name: 'Unova', minLevel: 5000 },
  { name: 'Kalos', minLevel: 10000 },
  { name: 'Alola', minLevel: 25000 },
  { name: 'Galar', minLevel: 40000 },
  { name: 'Paldea', minLevel: 75000 }
];

export function xpTotal(level: number): number {
  if (!Number.isFinite(level) || level <= 1) return 0;
  const L = Math.floor(level);
  return Math.round((50 / 3) * (L ** 3 - 6 * L ** 2 + 17 * L - 12));
}

export function xpForLevel(level: number): number {
  if (!Number.isFinite(level) || level <= 1) return 0;
  const L = Math.floor(level);
  return Math.max(0, xpTotal(L) - xpTotal(L - 1));
}

export function canEnterBattle(
  trainerLevel: number,
  pokemonLevel: number,
  isStarter = false
): boolean {
  if (isStarter) return true;
  return pokemonLevel <= trainerLevel + 5;
}

export function combineXpMultipliers(factors: number[]): number {
  return factors.reduce((acc, f) => (Number.isFinite(f) && f > 0 ? acc * f : acc), 1);
}

export function getNextRegionMilestone(
  trainerLevel: number,
  xpPerHour?: number | null
): RegionMilestone | null {
  const safeLevel = Math.max(1, Math.floor(trainerLevel));
  const next = REGIONS.find((r) => r.minLevel > safeLevel);
  if (!next) return null;

  const currentXp = xpTotal(safeLevel);
  const targetXp = xpTotal(next.minLevel);
  const prevRegion = [...REGIONS].reverse().find((r) => r.minLevel <= safeLevel) ?? REGIONS[0];
  const prevXp = xpTotal(prevRegion.minLevel);
  const xpRemaining = Math.max(0, targetXp - currentXp);
  const span = Math.max(1, targetXp - prevXp);
  const progressPct = Math.min(100, Math.max(0, ((currentXp - prevXp) / span) * 100));
  const etaHours =
    xpPerHour && Number.isFinite(xpPerHour) && xpPerHour > 0 ? xpRemaining / xpPerHour : null;

  return {
    region: next.name,
    targetLevel: next.minLevel,
    xpRemaining,
    progressPct: Number(progressPct.toFixed(1)),
    etaHours
  };
}
