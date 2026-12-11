import { describe, expect, it } from 'vitest';
import {
  analyzePokemon,
  calculateCombatHp,
  calculateGoldMarketNet,
  calculatePokemonGemFee,
  calculateRefinoCost,
  calculateSpeedDiscount,
  calculateStat,
  calculateTotalMultiplier,
  getQualityLabel,
  getSacrificePoints
} from '../src/core/wiki/pokemon';
import { ParsedPokemonSheet } from '../src/core/types';

function makeSheet(overrides: Partial<ParsedPokemonSheet> = {}): ParsedPokemonSheet {
  return {
    species: 'Charizard',
    level: 100,
    types: ['FIRE', 'FLYING'],
    potency: 1,
    quality: 1.05,
    ivTotal: 100,
    note: 2.5,
    isShiny: false,
    isLegendary: false,
    detectedAt: 1000,
    ...overrides
  };
}

describe('Wiki Pokemon Formulas & Analyzer', () => {
  it('computes quality labels and stat formulas accurately', () => {
    expect(getQualityLabel(0.85)).toBe('Fraca');
    expect(getQualityLabel(1.05)).toBe('Comum');
    expect(getQualityLabel(1.25)).toBe('Incomum');
    expect(getQualityLabel(1.45)).toBe('Rara');
    expect(getQualityLabel(1.55)).toBe('Épica');
    expect(getQualityLabel(1.75)).toBe('Lendária');

    expect(calculateTotalMultiplier(1, false, false)).toBe(1);
    expect(calculateTotalMultiplier(5, true, false)).toBe(6);
    expect(calculateTotalMultiplier(5, true, true)).toBe(24);
    expect(calculateTotalMultiplier(4, true, true)).toBe(15);

    const hpStat = calculateStat(78, 27, 100, 1.6, 'hp', 1);
    expect(hpStat).toBeGreaterThan(0);
    expect(calculateCombatHp(hpStat)).toBe(Math.max(24, Math.round(hpStat * 12)));
  });

  it('matches exact Wiki Speed cooldown examples', () => {
    const snorlax = calculateSpeedDiscount(30, 32);
    expect(snorlax.skillDiscountPct).toBeCloseTo(1.5, 2);
    expect(snorlax.move600CooldownSec).toBeCloseTo(59.1, 1);

    const jolteon = calculateSpeedDiscount(130, 32);
    expect(jolteon.skillDiscountPct).toBeCloseTo(6.25, 2);
    expect(jolteon.move600CooldownSec).toBeCloseTo(56.25, 1);

    const ninjask = calculateSpeedDiscount(160, 32);
    expect(ninjask.skillDiscountPct).toBe(7);
    expect(ninjask.move600CooldownSec).toBeCloseTo(55.8, 1);
    expect(ninjask.investidaSec).toBeCloseTo(1.68, 2);
    expect(ninjask.attackIntervalSec).toBeCloseTo(0.58, 2);
  });

  it('matches exact Wiki Refino cubic stone costs', () => {
    expect(calculateRefinoCost(1)).toEqual({ stepCost: 500, totalStones: 500 });
    expect(calculateRefinoCost(2)).toEqual({ stepCost: 3500, totalStones: 4000 });
    expect(calculateRefinoCost(5)).toEqual({ stepCost: 30500, totalStones: 62500 });
    expect(calculateRefinoCost(10)).toEqual({ stepCost: 135500, totalStones: 500000 });
  });

  it('matches exact Wiki progressive Gem fee and Gold fee', () => {
    expect(calculatePokemonGemFee(500)).toEqual({
      feeGems: 65,
      netGems: 435,
      effectiveRatePct: 13
    });
    expect(calculatePokemonGemFee(10000)).toEqual({
      feeGems: 890,
      netGems: 9110,
      effectiveRatePct: 8.9
    });
    expect(calculateGoldMarketNet(1000)).toEqual({ feeCoins: 150, netCoins: 850 });
  });

  it('matches Wiki Sacrifice points table', () => {
    expect(getSacrificePoints(3.4)).toBeNull();
    expect(getSacrificePoints(3.59)).toBe(20);
    expect(getSacrificePoints(4.0)).toBe(50);
    expect(getSacrificePoints(5.0)).toBe(220);
    expect(getSacrificePoints(6.4)).toBe(1000);
  });

  it('protects Legendary/Mythic (INESTIMÁVEL) and flags Shiny Gemas-only rule', () => {
    const legendary = analyzePokemon(
      makeSheet({
        species: 'Mewtwo',
        types: ['PSYCHIC'],
        isLegendary: true,
        note: null,
        noteLabel: 'INESTIMÁVEL'
      }),
      150
    );
    expect(legendary.verdict).toBe('GUARDAR_TREINAR');
    expect(legendary.sacrificePoints).toBeNull();
    expect(legendary.warnings.some((w) => w.includes('Coleção'))).toBe(true);

    const shiny = analyzePokemon(
      makeSheet({
        species: 'Pikachu',
        types: ['ELECTRIC'],
        isShiny: true,
        potency: 2,
        note: 5.4,
        level: 40
      }),
      10
    );
    expect(shiny.verdict).toBe('GUARDAR_TREINAR');
    expect(shiny.marketCurrencyRule).toBe('GEMAS_ONLY');
    expect(shiny.canUseInBattle).toBe(false);
  });

  it('recognizes fixed starter (q=1.6, IV=162) and classifies medium/weak Pokemon', () => {
    const starter = analyzePokemon(
      makeSheet({
        species: 'Charmander',
        types: ['FIRE'],
        level: 20,
        quality: 1.6,
        ivTotal: 162,
        isStarter: true,
        note: 4.5
      }),
      10
    );
    expect(starter.verdict).toBe('GUARDAR_TREINAR');
    expect(starter.canUseInBattle).toBe(true);

    const medium = analyzePokemon(makeSheet({ note: 3.7, level: 60, potency: 2 }), 60);
    expect(medium.verdict).toBe('SACRIFICIO');
    expect(medium.sacrificePoints).toBe(28);

    const weak = analyzePokemon(makeSheet({ note: 2.1, level: 20, potency: 1 }), 20);
    expect(weak.verdict).toBe('OFERENDA');
  });
});
