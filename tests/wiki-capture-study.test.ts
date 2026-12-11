import { describe, expect, it } from 'vitest';
import { calculateCaptureTable } from '../src/core/wiki/capture';
import {
  calculateBossTeamPenalty,
  calculatePvpRange,
  STUDY_MODULES,
  studyPokemonBuild
} from '../src/core/wiki/study-guide';
import { parseGameHudText } from '../src/core/parser/telemetry-parser';

describe('Wiki Capture ROI & Pokemon Study Engine', () => {
  it('matches exact Wiki capture probabilities per stage and ball', () => {
    const stage1 = calculateCaptureTable('stage1_of_3');
    expect(stage1.find((b) => b.ballId === 'poke')?.chancePct).toBeCloseTo(0.37, 2);
    expect(stage1.find((b) => b.ballId === 'ultra')?.chancePct).toBeCloseTo(1.46, 2);
    expect(stage1.find((b) => b.ballId === 'beast')?.chancePct).toBeCloseTo(2.93, 2);

    const finalStage = calculateCaptureTable('final_or_single');
    expect(finalStage.find((b) => b.ballId === 'poke')?.chancePct).toBe(0.3);
    expect(finalStage.find((b) => b.ballId === 'ultra')?.chancePct).toBeCloseTo(0.94, 2);
    expect(finalStage.find((b) => b.ballId === 'beast')?.chancePct).toBeCloseTo(1.88, 2);

    const boosted = calculateCaptureTable('stage1_of_3', {
      captureBoostShop: true,
      twitchBoost: true,
      kickBoost: true
    });
    expect(boosted.find((b) => b.ballId === 'beast')?.chancePct).toBeLessThanOrEqual(10.0);
  });

  it('computes exact PvP range and Z-Move physical vs special study', () => {
    expect(calculatePvpRange({ hp: 55, atk: 50, spAtk: 135 })?.tiles).toBe(4);
    expect(calculatePvpRange({ hp: 100, atk: 130, spAtk: 80 })?.tiles).toBe(1);
    expect(calculatePvpRange({ hp: 80, atk: 70, spAtk: 95 })?.tiles).toBe(2);
    expect(calculatePvpRange({ hp: 70, atk: 65, spAtk: 105 })?.tiles).toBe(3);

    const alakazamStudy = studyPokemonBuild({
      species: 'Alakazam',
      level: 100,
      types: ['PSYCHIC'],
      potency: 4,
      quality: 1.5,
      ivTotal: 150,
      baseStats: { hp: 55, atk: 50, def: 45, spAtk: 135, spDef: 95, speed: 120 },
      isShiny: false,
      isLegendary: false,
      detectedAt: 0
    });
    expect(alakazamStudy.pvpRange?.tiles).toBe(4);
    expect(alakazamStudy.recommendedZMoveCategory).toBe('E');
  });

  it('matches Wiki Boss team penalty (1 pokemon at boss level = 81x)', () => {
    expect(calculateBossTeamPenalty([300, 300, 300, 300, 300], 300).damageMultiplier).toBe(1);
    expect(calculateBossTeamPenalty([300], 300).damageMultiplier).toBe(81);
    expect(STUDY_MODULES.length).toBeGreaterThanOrEqual(5);
  });

  it('extracts current gold and item inventory counts from HUD text', () => {
    const t = parseGameHudText('Coins: 42.500\nSmall Potion x12\nRevive x4\nUltra Ball x35');
    expect(t.currentGold).toBe(42500);
    expect(t.inventory?.small_potion).toBe(12);
    expect(t.inventory?.revive).toBe(4);
    expect(t.inventory?.ultra_ball).toBe(35);
  });
});
