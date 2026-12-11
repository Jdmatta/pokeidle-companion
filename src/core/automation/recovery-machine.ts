import {
  AccountAutomationConfig,
  AccountAutomationRuntime,
  InventorySnapshot
} from '../types';
import { isInvalidHuntLabel } from './protocol-mapper';
import { PlannedPurchaseOrder, planRestock } from './restock-planner';
import { createInitialRouteRuntime } from './route-runner';

export const DEATH_WINDOW_MS = 5 * 60 * 1000;
export const RECOVERY_COOLDOWN_MS = 15 * 1000;

export type RecoveryStep =
  | { type: 'HEAL_TEAM' }
  | { type: 'BUY_ITEM'; order: PlannedPurchaseOrder }
  | { type: 'RETURN_TO_HUNT'; huntName: string; huntSlug?: string | null };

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
    wsConnected: false,
    lastKnownHunt: null,
    lastKnownHuntSlug: null,
    availableHunts: [],
    goldSpentSession: 0,
    recoveriesCount: 0,
    recentDeathTimestamps: [],
    lastRunAt: 0,
    logs: [],
    routeRuntime: createInitialRouteRuntime()
  };
}

export function buildBuyOnlyPlan(input: {
  currentGold: number | null;
  inventory: InventorySnapshot;
  config: AccountAutomationConfig;
}): {
  steps: RecoveryStep[];
  totalPlannedGold: number;
  skippedReasons: string[];
} {
  if (input.currentGold === null) {
    return {
      steps: [],
      totalPlannedGold: 0,
      skippedReasons: [
        'Gold atual ainda não detectado — aguarde a conexão do jogo ou recarregue a aba.'
      ]
    };
  }

  const plan = planRestock({
    currentGold: input.currentGold,
    inventory: input.inventory,
    config: input.config
  });

  const steps: RecoveryStep[] = plan.orders.map((order) => ({
    type: 'BUY_ITEM',
    order
  }));

  const skippedReasons = [...plan.skippedReasons];
  if (steps.length === 0 && skippedReasons.length === 0) {
    skippedReasons.push(
      'Nenhum item abaixo do estoque mínimo configurado (nada para comprar agora).'
    );
  }

  return {
    steps,
    totalPlannedGold: plan.totalCost,
    skippedReasons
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

  const pinnedRaw = (config.pinnedHuntName || '').trim();
  const pinnedValid = pinnedRaw && !isInvalidHuntLabel(pinnedRaw) ? pinnedRaw : '';
  const routeSlug =
    runtime.routeRuntime?.running && runtime.routeRuntime.currentStepHuntSlug
      ? runtime.routeRuntime.currentStepHuntSlug
      : null;
  const routeName =
    runtime.routeRuntime?.running && runtime.routeRuntime.currentStepHuntName
      ? runtime.routeRuntime.currentStepHuntName
      : null;
  const detectedName =
    runtime.lastKnownHunt && !isInvalidHuntLabel(runtime.lastKnownHunt)
      ? runtime.lastKnownHunt.trim()
      : '';
  const detectedSlug = runtime.lastKnownHuntSlug?.trim() || null;

  const targetHuntName = pinnedValid || routeName || detectedName || routeSlug || detectedSlug || '';
  const targetHuntSlug = pinnedValid ? null : routeSlug || detectedSlug;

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

  if (targetHuntName) {
    steps.push({
      type: 'RETURN_TO_HUNT',
      huntName: targetHuntName,
      huntSlug: targetHuntSlug
    });
  } else {
    skippedReasons.push(
      'Nenhuma hunt válida registrada ainda (defina uma hunt fixa ou entre em uma hunt para gravar).'
    );
  }

  return {
    shouldRun: true,
    reason: targetHuntName ? 'ready' : 'no_target_hunt',
    steps,
    recentDeaths: nextDeaths,
    totalPlannedGold,
    skippedReasons
  };
}
