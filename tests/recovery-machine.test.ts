import { describe, expect, it } from 'vitest';
import {
  createInitialAutomationRuntime,
  evaluateRecoveryTrigger
} from '../src/core/automation/recovery-machine';
import { createDefaultAutomationConfig } from '../src/core/automation/restock-planner';

describe('Death Auto-Recovery State Machine', () => {
  it('plans heal -> restock -> return to hunt when dying in hunt', () => {
    const config = createDefaultAutomationConfig();
    config.autoRecoverEnabled = true;
    config.autoBuyEnabled = true;
    config.minGoldToKeep = 10000;
    config.maxGoldToSpend = 20000;

    const runtime = createInitialAutomationRuntime();
    runtime.lastKnownHunt = 'Rota 2 (Caterpie)';
    runtime.lastKnownHuntSlug = 'caterpie';

    const decision = evaluateRecoveryTrigger({
      now: 100_000,
      inPokemonCenter: true,
      currentGold: 50000,
      inventory: { small_potion: 2, revive: 1, ultra_ball: 0 },
      config,
      runtime
    });

    expect(decision.shouldRun).toBe(true);
    expect(decision.reason).toBe('ready');
    expect(decision.steps[0]).toEqual({ type: 'HEAL_TEAM' });
    expect(decision.steps.some((s) => s.type === 'BUY_ITEM')).toBe(true);
    expect(decision.steps[decision.steps.length - 1]).toEqual({
      type: 'RETURN_TO_HUNT',
      huntName: 'Rota 2 (Caterpie)',
      huntSlug: 'caterpie'
    });
    expect(decision.totalPlannedGold).toBeLessThanOrEqual(20000);
  });

  it('triggers anti-death-loop circuit breaker after maxDeathsIn5Min', () => {
    const config = createDefaultAutomationConfig();
    config.autoRecoverEnabled = true;
    config.maxDeathsIn5Min = 3;

    const runtime = createInitialAutomationRuntime();
    runtime.lastKnownHunt = 'Outland 1';
    runtime.recentDeathTimestamps = [100_000, 140_000, 180_000];
    runtime.lastRunAt = 180_000;

    const decision = evaluateRecoveryTrigger({
      now: 220_000,
      inPokemonCenter: true,
      currentGold: 50000,
      inventory: {},
      config,
      runtime
    });

    expect(decision.shouldRun).toBe(false);
    expect(decision.reason).toBe('death_loop_paused');
  });

  it('skips buying safely when currentGold is unknown', () => {
    const config = createDefaultAutomationConfig();
    config.autoRecoverEnabled = true;
    config.autoBuyEnabled = true;
    config.pinnedHuntName = 'Viridian Forest';

    const runtime = createInitialAutomationRuntime();
    const decision = evaluateRecoveryTrigger({
      now: 500_000,
      inPokemonCenter: true,
      currentGold: null,
      inventory: {},
      config,
      runtime
    });

    expect(decision.shouldRun).toBe(true);
    expect(decision.steps.map((s) => s.type)).toEqual(['HEAL_TEAM', 'RETURN_TO_HUNT']);
    expect(decision.skippedReasons.some((r) => r.includes('Gold'))).toBe(true);
  });
});
