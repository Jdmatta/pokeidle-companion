import {
  ParsedPokemonSheet,
  PokemonAnalysis,
  PokemonSpeedInfo,
  PotencyTier,
  StatKey
} from '../types';
import { canEnterBattle } from './xp';

export const POTENCY_MULTIPLIERS: Record<PotencyTier, number> = {
  1: 1,
  2: 1.05,
  3: 1.1,
  4: 1.25,
  5: 2
};

export function getQualityLabel(quality: number): string {
  if (quality < 1.0) return 'Fraca';
  if (quality < 1.1) return 'Comum';
  if (quality < 1.3) return 'Incomum';
  if (quality < 1.5) return 'Rara';
  if (quality < 1.7) return 'Épica';
  return 'Lendária';
}

export function calculateStat(
  base: number,
  iv: number,
  level: number,
  quality: number,
  statKey: StatKey,
  multiplier: number
): number {
  const exp = statKey === 'hp' || statKey === 'speed' ? 0.95 : 0.8;
  return Math.round((base + 2 * iv) * (level / 100) * quality ** exp * multiplier);
}

export function calculateCombatHp(hpStat: number): number {
  return Math.max(24, Math.round(hpStat * 12));
}

export function calculateTotalMultiplier(
  potency: PotencyTier,
  isShiny: boolean,
  isLegendary: boolean
): number {
  return POTENCY_MULTIPLIERS[potency] * (isShiny ? 3 : 1) * (isLegendary ? 4 : 1);
}

export function calculateSpeedDiscount(baseSpeed: number, speedIv: number): PokemonSpeedInfo {
  const clampedIv = Math.max(1, Math.min(32, speedIv));
  const rawPotential =
    baseSpeed <= 120 ? baseSpeed / 20 : 6 + (baseSpeed - 120) / 40;
  const potential = Math.min(7, Math.max(0, rawPotential));
  const skillDiscountPct = Number(((potential * clampedIv) / 32).toFixed(4));
  const move600CooldownSec = Number((60 * (1 - skillDiscountPct / 100)).toFixed(2));
  const investidaSec = Number(Math.max(0.4, 2 - 0.01 * clampedIv).toFixed(2));
  const attackIntervalSec = Number(Math.max(0.4, 0.9 - 0.01 * clampedIv).toFixed(2));

  return {
    skillDiscountPct,
    move600CooldownSec,
    investidaSec,
    attackIntervalSec
  };
}

export function calculateRefinoCost(targetDegree: number): {
  stepCost: number;
  totalStones: number;
} {
  const n = Math.max(1, Math.floor(targetDegree));
  const stepCost = 500 * (3 * n ** 2 - 3 * n + 1);
  const totalStones = 500 * n ** 3;
  return { stepCost, totalStones };
}

export function calculatePokemonGemFee(priceGems: number): {
  feeGems: number;
  netGems: number;
  effectiveRatePct: number;
} {
  const price = Math.max(0, priceGems);
  if (price === 0) return { feeGems: 0, netGems: 0, effectiveRatePct: 0 };

  const tier1 = Math.min(price, 500);
  const tier2 = Math.max(0, Math.min(price, 5000) - 500);
  const tier3 = Math.max(0, price - 5000);

  const feeGems = Math.round(tier1 * 0.13 + tier2 * 0.1 + tier3 * 0.075);
  const netGems = Math.max(0, price - feeGems);
  const effectiveRatePct = Number(((feeGems / price) * 100).toFixed(2));
  return { feeGems, netGems, effectiveRatePct };
}

export function calculateGoldMarketNet(priceCoins: number): {
  feeCoins: number;
  netCoins: number;
} {
  const price = Math.max(0, priceCoins);
  const feeCoins = Math.round(price * 0.15);
  return { feeCoins, netCoins: Math.max(0, price - feeCoins) };
}

const SACRIFICE_BREAKPOINTS: ReadonlyArray<{ minNote: number; points: number }> = [
  { minNote: 6.4, points: 1000 },
  { minNote: 6.2, points: 800 },
  { minNote: 6.0, points: 640 },
  { minNote: 5.5, points: 380 },
  { minNote: 5.0, points: 220 },
  { minNote: 4.5, points: 120 },
  { minNote: 4.0, points: 50 },
  { minNote: 3.9, points: 40 },
  { minNote: 3.8, points: 34 },
  { minNote: 3.7, points: 28 },
  { minNote: 3.6, points: 24 },
  { minNote: 3.5, points: 20 }
];

export function getSacrificePoints(note: number | null | undefined): number | null {
  if (note === null || note === undefined || !Number.isFinite(note)) return null;
  const flooredTenth = Math.floor(note * 10 + 1e-9) / 10;
  if (flooredTenth < 3.5) return null;
  for (const row of SACRIFICE_BREAKPOINTS) {
    if (flooredTenth >= row.minNote) return row.points;
  }
  return null;
}

export function analyzePokemon(
  sheet: ParsedPokemonSheet,
  trainerLevel: number
): PokemonAnalysis {
  const isLegendary = sheet.isLegendary || sheet.noteLabel === 'INESTIMÁVEL';
  const multiplier = calculateTotalMultiplier(sheet.potency, sheet.isShiny, isLegendary);
  const qualityLabel = getQualityLabel(sheet.quality);
  const ivPct = Math.round((sheet.ivTotal / 192) * 100);
  const isLikelyStarter =
    Boolean(sheet.isStarter) ||
    (Math.abs(sheet.quality - 1.6) < 0.005 && sheet.ivTotal === 162);

  const canUseInBattle = canEnterBattle(trainerLevel, sheet.level, isLikelyStarter);
  const note = sheet.note ?? null;
  const marketEligible =
    isLegendary ||
    sheet.isShiny ||
    sheet.potency === 5 ||
    (sheet.level >= 50 && note !== null && note >= 3.5);
  const marketCurrencyRule: PokemonAnalysis['marketCurrencyRule'] = sheet.isShiny
    ? 'GEMAS_ONLY'
    : marketEligible
      ? 'COINS_OR_GEMAS'
      : 'NOT_ELIGIBLE';

  const sacrificePoints =
    isLegendary || isLikelyStarter ? null : getSacrificePoints(note);

  const speedInfo =
    sheet.baseStats?.speed && sheet.ivs?.speed
      ? calculateSpeedDiscount(sheet.baseStats.speed, sheet.ivs.speed)
      : sheet.ivs?.speed
        ? calculateSpeedDiscount(80, sheet.ivs.speed)
        : null;

  const reasons: string[] = [];
  const warnings: string[] = [];

  if (!canUseInBattle) {
    warnings.push(
      `Trava +5 níveis: Nv ${sheet.level} exige treinador Nv ${sheet.level - 5} (você está Nv ${trainerLevel}).`
    );
  }

  if (isLegendary) {
    reasons.push('Lendário/Mítico tem ×4 em todos os stats (INESTIMÁVEL — sem teto de nota).');
    reasons.push(`Multiplicador total atual: ×${multiplier}.`);
    warnings.push('Mantenha na Coleção (★): nunca sacrifique nem venda ao NPC.');
    return {
      verdict: 'GUARDAR_TREINAR',
      verdictLabel: 'Guardar / Proteger na Coleção',
      verdictColor: 'violet',
      reasons,
      warnings,
      multiplier,
      qualityLabel,
      ivTotal: sheet.ivTotal,
      ivPct,
      marketEligible: true,
      marketCurrencyRule: 'GEMAS_ONLY',
      canUseInBattle,
      sacrificePoints: null,
      speedInfo
    };
  }

  if (isLikelyStarter) {
    reasons.push('Inicial fixo (q=1,6 Épica, IV 27×6 = 162) — sempre entra em campo sem trava de nível.');
    reasons.push('Abates como ativo destravam Ao2 (150k) e TM (300k, power 1.400 PvE / 900 PvP).');
    return {
      verdict: 'GUARDAR_TREINAR',
      verdictLabel: 'Inicial Principal — Focar Abates',
      verdictColor: 'emerald',
      reasons,
      warnings,
      multiplier,
      qualityLabel,
      ivTotal: sheet.ivTotal,
      ivPct,
      marketEligible: false,
      marketCurrencyRule: 'NOT_ELIGIBLE',
      canUseInBattle: true,
      sacrificePoints: null,
      speedInfo
    };
  }

  if (sheet.isShiny) {
    reasons.push(`Shiny dá ×3 nos stats (total ×${multiplier}) e vale 10× no NPC.`);
    reasons.push('No Mercado da Comunidade, Shiny só pode ser anunciado em Gemas (nunca Coins).');
    warnings.push(
      'Evolução Shiny exige Shiny Stone do tipo primário (10 fragmentos na Outland ou 5 shinys iguais na Oferenda). No Sacrifício Shiny rende 1 Fragmento de Ovo Shiny.'
    );
    return {
      verdict: 'GUARDAR_TREINAR',
      verdictLabel: 'Shiny — Guardar / Mercado em Gemas',
      verdictColor: 'violet',
      reasons,
      warnings,
      multiplier,
      qualityLabel,
      ivTotal: sheet.ivTotal,
      ivPct,
      marketEligible: true,
      marketCurrencyRule: 'GEMAS_ONLY',
      canUseInBattle,
      sacrificePoints,
      speedInfo
    };
  }

  if (sheet.potency >= 4 || sheet.quality >= 1.5 || (note !== null && note >= 5.0)) {
    reasons.push(
      `Nascimento forte: P${sheet.potency} (×${POTENCY_MULTIPLIERS[sheet.potency]}), Qualidade ${sheet.quality.toFixed(3)} (${qualityLabel}).`
    );
    if (sheet.potency === 5) {
      reasons.push('P5 (0,0050% de chance) entra no Mercado em qualquer nível e nunca entra no Auto Selecionar.');
    } else if (sheet.level < 50) {
      reasons.push('Treine até Nv 50 (ou evolua/use XP Share) caso queira liberar o Mercado da Comunidade.');
    }
    return {
      verdict: 'GUARDAR_TREINAR',
      verdictLabel: 'Guardar / Treinar (Alto Potencial)',
      verdictColor: 'emerald',
      reasons,
      warnings,
      multiplier,
      qualityLabel,
      ivTotal: sheet.ivTotal,
      ivPct,
      marketEligible,
      marketCurrencyRule,
      canUseInBattle,
      sacrificePoints,
      speedInfo
    };
  }

  if (note !== null && note >= 3.5) {
    const pts = sacrificePoints ?? 20;
    reasons.push(
      `Nota ${note.toFixed(2)} está na faixa mediana (3,5+): rende ${pts} pts no Sacrifício (Nível 5 = 1.000 pts = 14 dias de +20% XP).`
    );
    if (sheet.level >= 50) {
      reasons.push('Também atende ao piso do Mercado (Nv 50+ e Nota 3,5+), mas a faixa 3,5–4,0 costuma encalhar (taxa 15% Coins + pensão 100k/dia).');
    } else {
      reasons.push('Abaixo do Nv 50 não entra no Mercado; usar no Sacrifício evita gastar tempo upando.');
    }
    return {
      verdict: 'SACRIFICIO',
      verdictLabel: `Sacrifício (+${pts} pts XP)`,
      verdictColor: 'amber',
      reasons,
      warnings,
      multiplier,
      qualityLabel,
      ivTotal: sheet.ivTotal,
      ivPct,
      marketEligible,
      marketCurrencyRule,
      canUseInBattle,
      sacrificePoints: pts,
      speedInfo
    };
  }

  if (sheet.potency <= 2 && (note === null || note < 3.5)) {
    reasons.push('Nota abaixo de 3,5 e potência comum: sem valor de Mercado nem Sacrifício.');
    reasons.push('Na Oferenda vale 20% da roleta por pedra de evolução do tipo dele; no NPC gera Coins imediatos (potência não altera preço NPC).');
    return {
      verdict: 'OFERENDA',
      verdictLabel: 'Oferenda (Pedra) ou Vender NPC',
      verdictColor: 'sky',
      reasons,
      warnings,
      multiplier,
      qualityLabel,
      ivTotal: sheet.ivTotal,
      ivPct,
      marketEligible: false,
      marketCurrencyRule: 'NOT_ELIGIBLE',
      canUseInBattle,
      sacrificePoints: null,
      speedInfo
    };
  }

  reasons.push('Exemplar mediano sem destaque de potência ou qualidade.');
  return {
    verdict: 'NPC',
    verdictLabel: 'Vender NPC / Oferenda',
    verdictColor: 'slate',
    reasons,
    warnings,
    multiplier,
    qualityLabel,
    ivTotal: sheet.ivTotal,
    ivPct,
    marketEligible,
    marketCurrencyRule,
    canUseInBattle,
    sacrificePoints,
    speedInfo
  };
}
