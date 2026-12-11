export type EvolutionStage = 'stage1_of_3' | 'middle_or_1_of_2' | 'final_or_single';

export interface BallCaptureStats {
  ballId: 'poke' | 'great' | 'super' | 'ultra' | 'beast';
  name: string;
  efficiency: number;
  priceGold: number | null;
  chancePct: number;
  avgThrows: number;
  avgGoldCost: number | null;
}

const STAGE_FACTORS: Record<EvolutionStage, number> = {
  stage1_of_3: 2.87,
  middle_or_1_of_2: 3.57,
  final_or_single: 4.47
};

const BALLS: ReadonlyArray<{
  ballId: BallCaptureStats['ballId'];
  name: string;
  efficiency: number;
  priceGold: number | null;
}> = [
  { ballId: 'poke', name: 'Poke Ball', efficiency: 1, priceGold: 5 },
  { ballId: 'great', name: 'Great Ball', efficiency: 2, priceGold: 20 },
  { ballId: 'super', name: 'Super Ball', efficiency: 3, priceGold: 50 },
  { ballId: 'ultra', name: 'Ultra Ball', efficiency: 4, priceGold: 130 },
  { ballId: 'beast', name: 'Beast Ball', efficiency: 8, priceGold: null }
];

export interface CaptureBoostOptions {
  captureBoostShop?: boolean;
  twitchBoost?: boolean;
  kickBoost?: boolean;
  safariBonus?: boolean;
  preyStars?: 0 | 1 | 2 | 3 | 4 | 5;
}

export function calculateCaptureTable(
  stage: EvolutionStage,
  boosts: CaptureBoostOptions = {}
): BallCaptureStats[] {
  const factor = STAGE_FACTORS[stage];
  let boostMult = 1;
  if (boosts.captureBoostShop) boostMult *= 2;
  if (boosts.twitchBoost) boostMult *= 1.15;
  if (boosts.kickBoost) boostMult *= 1.15;
  if (boosts.safariBonus) boostMult *= 1.15;
  if (boosts.preyStars && boosts.preyStars > 0 && !boosts.safariBonus) {
    boostMult *= 1 + (boosts.preyStars * 2) / 100;
  }

  return BALLS.map((ball) => {
    const baseFallen = 0.0075 * (ball.efficiency / factor) * 1.4;
    const clampedBase = Math.min(0.1, Math.max(0.003, baseFallen));
    const finalChance = Math.min(0.1, clampedBase * boostMult);
    const chancePct = Number((finalChance * 100).toFixed(2));
    const avgThrows = Math.round(1 / finalChance);
    const avgGoldCost = ball.priceGold !== null ? Math.round(avgThrows * ball.priceGold) : null;

    return {
      ballId: ball.ballId,
      name: ball.name,
      efficiency: ball.efficiency,
      priceGold: ball.priceGold,
      chancePct,
      avgThrows,
      avgGoldCost
    };
  });
}
