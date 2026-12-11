import { describe, expect, it } from 'vitest';
import {
  createDefaultAutomationConfig,
  NPC_CATALOG_MAP,
  planRestock
} from '../src/core/automation/restock-planner';

describe('Auto-Restock Planner (Gold Reserve & Cap)', () => {
  it('strictly preserves minGoldToKeep and never exceeds maxGoldToSpend', () => {
    const config = createDefaultAutomationConfig();
    config.autoBuyEnabled = true;
    config.minGoldToKeep = 20000;
    config.maxGoldToSpend = 5000;

    const plan = planRestock({
      currentGold: 30000,
      inventory: { small_potion: 0, revive: 0, ultra_ball: 0 },
      config
    });

    expect(plan.effectiveBudget).toBe(5000);
    expect(plan.totalCost).toBeLessThanOrEqual(5000);
    expect(plan.projectedRemainingGold).toBeGreaterThanOrEqual(20000);
    // Priority order: Small Potion (40 * 50 = 2000) -> Revive (5 * 600 = 3000) -> total 5000, Ultra Ball skipped
    expect(plan.orders.map((o) => o.itemId)).toEqual(['small_potion', 'revive']);
    expect(plan.orders[0].quantity).toBe(40);
    expect(plan.orders[1].quantity).toBe(5);
    expect(plan.totalCost).toBe(5000);
  });

  it('buys nothing when current gold is at or below minGoldToKeep', () => {
    const config = createDefaultAutomationConfig();
    config.minGoldToKeep = 15000;
    config.maxGoldToSpend = 50000;

    const plan = planRestock({
      currentGold: 14000,
      inventory: { small_potion: 0, revive: 0, ultra_ball: 0 },
      config
    });

    expect(plan.orders).toHaveLength(0);
    expect(plan.totalCost).toBe(0);
    expect(plan.projectedRemainingGold).toBe(14000);
    expect(plan.skippedReasons[0]).toContain('reserva mínima');
  });

  it('only buys items at or below minStock and caps single order at 9999', () => {
    const config = createDefaultAutomationConfig();
    config.minGoldToKeep = 0;
    config.maxGoldToSpend = 10_000_000;
    config.items = [
      { itemId: 'poke_ball', enabled: true, minStock: 10, targetStock: 20000 },
      { itemId: 'small_potion', enabled: true, minStock: 10, targetStock: 40 }
    ];

    const plan = planRestock({
      currentGold: 5_000_000,
      inventory: { poke_ball: 5, small_potion: 25 },
      config
    });

    expect(plan.orders).toHaveLength(1);
    expect(plan.orders[0].itemId).toBe('poke_ball');
    expect(plan.orders[0].quantity).toBe(9999);
    expect(plan.orders[0].totalCost).toBe(9999 * NPC_CATALOG_MAP.poke_ball.price);
  });
});
