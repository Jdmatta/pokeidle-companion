import { describe, expect, it } from 'vitest';
import {
  amplifyHuntEffectiveness,
  findSeasonalTypeByDayName,
  getBaseEffectiveness,
  getSeasonalDamageModifier,
  recommendHuntMatchups
} from '../src/core/wiki/types';

describe('Wiki Type Chart & Seasonal Days', () => {
  it('computes dual-type effectiveness and hunt amplification', () => {
    const waterVsRockGround = getBaseEffectiveness('WATER', ['ROCK', 'GROUND']);
    expect(waterVsRockGround).toBe(4);
    expect(amplifyHuntEffectiveness(waterVsRockGround)).toBe(5.5);

    const fireVsWater = getBaseEffectiveness('FIRE', ['WATER']);
    expect(fireVsWater).toBe(0.5);
    expect(amplifyHuntEffectiveness(fireVsWater)).toBe(0.333);

    const normalVsGhost = getBaseEffectiveness('NORMAL', ['GHOST']);
    expect(normalVsGhost).toBe(0);
    expect(amplifyHuntEffectiveness(normalVsGhost)).toBe(0);
  });

  it('applies Novato Shield rules for Seasonal Day combat modifiers', () => {
    expect(getSeasonalDamageModifier(true, false, true, true)).toBe(2);
    expect(getSeasonalDamageModifier(true, false, true, false)).toBe(1);
    expect(getSeasonalDamageModifier(false, true, false, true)).toBe(0.25);
    expect(getSeasonalDamageModifier(true, true, false, true)).toBe(0.5);
  });

  it('detects seasonal day names and builds recommendations', () => {
    expect(findSeasonalTypeByDayName('Hoje é Dia Chuvoso no servidor')).toEqual({
      dayName: 'Dia Chuvoso',
      type: 'WATER'
    });

    const recNovato = recommendHuntMatchups(['FIRE'], 'WATER', 10);
    expect(recNovato.hasNovatoShield).toBe(true);
    expect(recNovato.strongTargets).toContain('GRASS');
    expect(recNovato.avoidTargets).toContain('WATER');
    expect(recNovato.seasonalWarning).toBeNull();

    const recVet = recommendHuntMatchups(['FIRE'], 'WATER', 2000);
    expect(recVet.hasNovatoShield).toBe(false);
    expect(recVet.seasonalWarning).toContain('Dia Chuvoso');
  });
});
