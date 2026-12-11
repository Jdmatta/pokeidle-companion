import { PokemonType } from '../types';

export const NOVATO_SHIELD_DEFAULT_MEDIAN = 1605;

export interface TypeMeta {
  id: PokemonType;
  labelPt: string;
  seasonalDay: string;
  color: string;
}

export const ALL_TYPES: ReadonlyArray<TypeMeta> = [
  { id: 'NORMAL', labelPt: 'Normal', seasonalDay: 'Dia de Céu Limpo', color: '#9ca3af' },
  { id: 'FIRE', labelPt: 'Fogo', seasonalDay: 'Dia Escaldante', color: '#f97316' },
  { id: 'WATER', labelPt: 'Água', seasonalDay: 'Dia Chuvoso', color: '#3b82f6' },
  { id: 'GRASS', labelPt: 'Planta', seasonalDay: 'Dia Florido', color: '#22c55e' },
  { id: 'ELECTRIC', labelPt: 'Elétrico', seasonalDay: 'Dia de Tempestade', color: '#eab308' },
  { id: 'ICE', labelPt: 'Gelo', seasonalDay: 'Dia de Nevasca', color: '#38bdf8' },
  { id: 'FIGHTING', labelPt: 'Lutador', seasonalDay: 'Dia de Treino', color: '#ef4444' },
  { id: 'POISON', labelPt: 'Veneno', seasonalDay: 'Dia Tóxico', color: '#a855f7' },
  { id: 'GROUND', labelPt: 'Terra', seasonalDay: 'Dia de Terremoto', color: '#ca8a04' },
  { id: 'FLYING', labelPt: 'Voador', seasonalDay: 'Dia de Ventania', color: '#818cf8' },
  { id: 'PSYCHIC', labelPt: 'Psíquico', seasonalDay: 'Dia Telepático', color: '#ec4899' },
  { id: 'BUG', labelPt: 'Inseto', seasonalDay: 'Dia do Enxame', color: '#84cc16' },
  { id: 'ROCK', labelPt: 'Pedra', seasonalDay: 'Dia de Avalanche', color: '#b45309' },
  { id: 'GHOST', labelPt: 'Fantasma', seasonalDay: 'Dia Assombrado', color: '#7e22ce' },
  { id: 'DRAGON', labelPt: 'Dragão', seasonalDay: 'Dia do Dragão', color: '#6366f1' },
  { id: 'DARK', labelPt: 'Sombrio', seasonalDay: 'Noite Eterna', color: '#475569' },
  { id: 'STEEL', labelPt: 'Aço', seasonalDay: 'Dia da Forja', color: '#64748b' },
  { id: 'FAIRY', labelPt: 'Fada', seasonalDay: 'Dia Encantado', color: '#f472b6' }
];

export const SEASONAL_DAYS: ReadonlyArray<{ dayName: string; type: PokemonType }> = ALL_TYPES.map(
  (t) => ({ dayName: t.seasonalDay, type: t.id })
);

const TYPE_CHART: Record<PokemonType, Partial<Record<PokemonType, number>>> = {
  NORMAL: { ROCK: 0.5, GHOST: 0, STEEL: 0.5 },
  FIRE: { FIRE: 0.5, WATER: 0.5, GRASS: 2, ICE: 2, BUG: 2, ROCK: 0.5, DRAGON: 0.5, STEEL: 2 },
  WATER: { FIRE: 2, WATER: 0.5, GRASS: 0.5, GROUND: 2, ROCK: 2, DRAGON: 0.5 },
  GRASS: {
    FIRE: 0.5,
    WATER: 2,
    GRASS: 0.5,
    POISON: 0.5,
    GROUND: 2,
    FLYING: 0.5,
    BUG: 0.5,
    ROCK: 2,
    DRAGON: 0.5,
    STEEL: 0.5
  },
  ELECTRIC: { WATER: 2, GRASS: 0.5, ELECTRIC: 0.5, GROUND: 0, FLYING: 2, DRAGON: 0.5 },
  ICE: { FIRE: 0.5, WATER: 0.5, GRASS: 2, ICE: 0.5, GROUND: 2, FLYING: 2, DRAGON: 2, STEEL: 0.5 },
  FIGHTING: {
    NORMAL: 2,
    ICE: 2,
    POISON: 0.5,
    FLYING: 0.5,
    PSYCHIC: 0.5,
    BUG: 0.5,
    ROCK: 2,
    GHOST: 0,
    DARK: 2,
    STEEL: 2,
    FAIRY: 0.5
  },
  POISON: { GRASS: 2, POISON: 0.5, GROUND: 0.5, ROCK: 0.5, GHOST: 0.5, STEEL: 0, FAIRY: 2 },
  GROUND: { FIRE: 2, GRASS: 0.5, ELECTRIC: 2, POISON: 2, FLYING: 0, BUG: 0.5, ROCK: 2, STEEL: 2 },
  FLYING: { GRASS: 2, ELECTRIC: 0.5, FIGHTING: 2, BUG: 2, ROCK: 0.5, STEEL: 0.5 },
  PSYCHIC: { FIGHTING: 2, POISON: 2, PSYCHIC: 0.5, DARK: 0, STEEL: 0.5 },
  BUG: {
    FIRE: 0.5,
    GRASS: 2,
    FIGHTING: 0.5,
    POISON: 0.5,
    FLYING: 0.5,
    PSYCHIC: 2,
    GHOST: 0.5,
    DARK: 2,
    STEEL: 0.5,
    FAIRY: 0.5
  },
  ROCK: { FIRE: 2, ICE: 2, FIGHTING: 0.5, GROUND: 0.5, FLYING: 2, BUG: 2, STEEL: 0.5 },
  GHOST: { NORMAL: 0, PSYCHIC: 2, GHOST: 2, DARK: 0.5 },
  DRAGON: { DRAGON: 2, STEEL: 0.5, FAIRY: 0 },
  DARK: { FIGHTING: 0.5, PSYCHIC: 2, GHOST: 2, DARK: 0.5, FAIRY: 0.5 },
  STEEL: { FIRE: 0.5, WATER: 0.5, ELECTRIC: 0.5, ICE: 2, ROCK: 2, STEEL: 0.5, FAIRY: 2 },
  FAIRY: { FIRE: 0.5, FIGHTING: 2, POISON: 0.5, DRAGON: 2, DARK: 2, STEEL: 0.5 }
};

export function getBaseEffectiveness(
  attackType: PokemonType,
  defenderTypes: PokemonType[]
): number {
  const row = TYPE_CHART[attackType];
  return defenderTypes.reduce((mult, defType) => mult * (row[defType] ?? 1), 1);
}

export function amplifyHuntEffectiveness(base: number): number {
  if (base === 0) return 0;
  if (Math.abs(base - 0.25) < 0.001) return 0.167;
  if (Math.abs(base - 0.5) < 0.001) return 0.333;
  if (Math.abs(base - 2) < 0.001) return 2.5;
  if (Math.abs(base - 4) < 0.001) return 5.5;
  return base;
}

export function getSeasonalDamageModifier(
  attackerHasDayType: boolean,
  defenderHasDayType: boolean,
  hasNovatoShield: boolean,
  isPlayerAttacking: boolean
): number {
  if (hasNovatoShield) {
    if (isPlayerAttacking) {
      return attackerHasDayType ? 2 : 1;
    }
    return defenderHasDayType ? 0.25 : 1;
  }

  if (attackerHasDayType && !defenderHasDayType) return 2;
  if (!attackerHasDayType && defenderHasDayType) return 0.25;
  if (attackerHasDayType && defenderHasDayType) return 0.5;
  return 1;
}

export function findSeasonalTypeByDayName(text: string): { dayName: string; type: PokemonType } | null {
  const normalized = text.toLowerCase();
  for (const entry of SEASONAL_DAYS) {
    if (normalized.includes(entry.dayName.toLowerCase())) {
      return entry;
    }
  }
  return null;
}

export function recommendHuntMatchups(
  attackerTypes: PokemonType[],
  seasonalType: PokemonType | null,
  trainerLevel: number,
  medianLevel = NOVATO_SHIELD_DEFAULT_MEDIAN
): {
  strongTargets: PokemonType[];
  avoidTargets: PokemonType[];
  hasNovatoShield: boolean;
  seasonalWarning: string | null;
  seasonalBonus: string | null;
} {
  const hasNovatoShield = trainerLevel < medianLevel;
  const strongSet = new Set<PokemonType>();
  const avoidSet = new Set<PokemonType>();

  for (const atk of attackerTypes) {
    for (const meta of ALL_TYPES) {
      const huntMult = amplifyHuntEffectiveness(getBaseEffectiveness(atk, [meta.id]));
      if (huntMult >= 2.5) strongSet.add(meta.id);
    }
  }

  for (const meta of ALL_TYPES) {
    const bestHuntMult = Math.max(
      ...attackerTypes.map((atk) => amplifyHuntEffectiveness(getBaseEffectiveness(atk, [meta.id])))
    );
    if (bestHuntMult < 1) {
      avoidSet.add(meta.id);
    }
  }

  const dayMeta = seasonalType ? ALL_TYPES.find((t) => t.id === seasonalType) : null;
  const attackerHasSeasonal = Boolean(seasonalType && attackerTypes.includes(seasonalType));

  let seasonalBonus: string | null = null;
  let seasonalWarning: string | null = null;

  if (dayMeta) {
    if (attackerHasSeasonal) {
      seasonalBonus = hasNovatoShield
        ? `${dayMeta.seasonalDay}: seu ${dayMeta.labelPt} bate ×2 e o Shield do Novato anula o buff dos selvagens.`
        : `${dayMeta.seasonalDay}: seu ${dayMeta.labelPt} está 2× mais forte (em alvos ${dayMeta.labelPt} vira ×0,5).`;
    }
    if (!hasNovatoShield) {
      seasonalWarning = `${dayMeta.seasonalDay}: sem Shield do Novato (≥ Nv ${medianLevel}), selvagens ${dayMeta.labelPt} têm 2× ATK/DEF/HP (você bate ×0,25 se não for ${dayMeta.labelPt}).`;
    } else if (!attackerHasSeasonal) {
      seasonalBonus = `Shield do Novato ativo (< Nv ${medianLevel}): selvagens ${dayMeta.labelPt} NÃO recebem o buff de 2× contra você.`;
    }
  }

  return {
    strongTargets: Array.from(strongSet),
    avoidTargets: Array.from(avoidSet),
    hasNovatoShield,
    seasonalWarning,
    seasonalBonus
  };
}
