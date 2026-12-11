import {
  AccountAutomationConfig,
  AccountAutomationRuntime,
  InventorySnapshot
} from '../types';
import { PlannedPurchaseOrder, planRestock } from './restock-planner';

export const DEATH_WINDOW_MS = 5 * 60 * 1000;
export const RECOVERY_COOLDOWN_MS = 15 * 1000;

export type RecoveryStep =
  | { type: 'HEAL_TEAM' }
  | { type: 'BUY_ITEM'; order: PlannedPurchaseOrder }
  | { type: 'RETURN_TO_HUNT'; huntName: string };

export interface RecoveryDecision {
  shouldRun: boolean;
  reason:
    | 'ready'
    | 'disabled'
    | 'not_in_center'
    | 'busy'
    | 'cooldown'
    | 'death_loop_paused'
    | 'no_target_hunt';
  steps: RecoveryStep[];
  recentDeaths: number[];
  totalPlannedGold: number;
  skippedReasons: string[];
}

export function createInitialAutomationRuntime(): AccountAutomationRuntime {
  return {
    phase: 'idle',
    lastKnownHunt: null,
    goldSpentSession: 0,
    recoveriesCount: 0,
    recentDeathTimestamps: [],
    lastRunAt: 0,
    logs: []
  };
}

export function evaluateRecoveryTrigger(input: {
  now: number;
  inPokemonCenter: boolean;
  currentGold: number | null;
  inventory: InventorySnapshot;
  config: AccountAutomationConfig;
  runtime: AccountAutomationRuntime;
}): RecoveryDecision {
  const { now, inPokemonCenter, config, runtime } = input;
  const recentDeaths = runtime.recentDeathTimestamps.filter((ts) => now - ts <= DEATH_WINDOW_MS);

  if (!config.autoRecoverEnabled) {
    return {
      shouldRun: false,
      reason: 'disabled',
      steps: [],
      recentDeaths,
      totalPlannedGold: 0,
      skippedReasons: []
    };
  }

  if (!inPokemonCenter) {
    return {
      shouldRun: false,
      reason: 'not_in_center',
      steps: [],
      recentDeaths,
      totalPlannedGold: 0,
      skippedReasons: []
    };
  }

  if (runtime.phase !== 'idle') {
    return {
      shouldRun: false,
      reason: 'busy',
      steps: [],
      recentDeaths,
      totalPlannedGold: 0,
      skippedReasons: []
    };
  }

  if (now - runtime.lastRunAt < RECOVERY_COOLDOWN_MS) {
    return {
      shouldRun: false,
      reason: 'cooldown',
      steps: [],
      recentDeaths,
      totalPlannedGold: 0,
      skippedReasons: []
    };
  }

  const nextDeaths = [...recentDeaths, now];
  const maxDeaths = Math.max(1, Math.floor(config.maxDeathsIn5Min));
  if (nextDeaths.length > maxDeaths) {
    return {
      shouldRun: false,
      reason: 'death_loop_paused',
      steps: [],
      recentDeaths: nextDeaths,
      totalPlannedGold: 0,
      skippedReasons: [
        `Pausado: mais de ${maxDeaths} mortes em 5 min (proteção contra perda de 10% XP por morte).`
      ]
    };
  }

  const targetHunt = (config.pinnedHuntName || runtime.lastKnownHunt || '').trim();
  const steps: RecoveryStep[] = [{ type: 'HEAL_TEAM' }];

  let totalPlannedGold = 0;
  let skippedReasons: string[] = [];

  if (config.autoBuyEnabled) {
    if (input.currentGold === null) {
      skippedReasons.push('Gold atual ainda não detectado no HUD — compra ignorada com segurança.');
    } else {
      const plan = planRestock({
        currentGold: input.currentGold,
        inventory: input.inventory,
        config
      });
      totalPlannedGold = plan.totalCost;
      skippedReasons = plan.skippedReasons;
      for (const order of plan.orders) {
        steps.push({ type: 'BUY_ITEM', order });
      }
    }
  }

  if (targetHunt) {
    steps.push({ type: 'RETURN_TO_HUNT', huntName: targetHunt });
  } else {
    skippedReasons.push('Nenhuma hunt registrada ainda (defina uma hunt fixa ou cace antes para gravar).');
  }

  return {
    shouldRun: true,
    reason: targetHunt ? 'ready' : 'no_target_hunt',
    steps,
    recentDeaths: nextDeaths,
    totalPlannedGold,
    skippedReasons
  };
}
