import {
  AccountRuntimeState,
  PokemonType,
  ScriptRouteId,
  ScriptRoutePlan,
  ScriptRouteRuntime
} from '../types';
import { generateRouteById } from './route-planner';

/**
 * Wiki rule: switching hunt areas has a 10-second cooldown. We enforce a polite
 * 15-second minimum gap between automatic route actions so we never trigger cooldown errors.
 */
export const ROUTE_MIN_ACTION_GAP_MS = 15_000;

/**
 * When auto-scaling on trainer level-up, require at least 60s in the previous hunt
 * before stepping up again so rapid early level-ups don't cause area hopping spam.
 */
export const ROUTE_AUTO_SCALE_DWELL_MS = 60_000;

export function createInitialRouteRuntime(): ScriptRouteRuntime {
  return {
    activeRouteId: null,
    activeRouteName: null,
    running: false,
    autoScaleEnabled: true,
    targetStoneType: null,
    currentStepIndex: 0,
    currentStepLabel: null,
    currentStepHuntSlug: null,
    currentStepHuntName: null,
    stepStartedAt: 0,
    nextSwitchAt: null,
    lastActionAt: 0,
    switchesCount: 0,
    pausedReason: null
  };
}

export function createStartedRouteRuntime(input: {
  plan: ScriptRoutePlan;
  autoScaleEnabled: boolean;
  targetStoneType: PokemonType | null;
  now: number;
}): ScriptRouteRuntime {
  const step = input.plan.steps[0];
  const durationMs = Math.max(5, step?.durationMin ?? 30) * 60 * 1000;

  return {
    activeRouteId: input.plan.id,
    activeRouteName: input.plan.name,
    running: true,
    autoScaleEnabled: input.autoScaleEnabled,
    targetStoneType: input.targetStoneType,
    currentStepIndex: 0,
    currentStepLabel: step?.label ?? null,
    currentStepHuntSlug: step?.huntSlug ?? null,
    currentStepHuntName: step?.huntName ?? null,
    stepStartedAt: input.now,
    nextSwitchAt: input.plan.steps.length > 1 ? input.now + durationMs : null,
    lastActionAt: 0,
    switchesCount: 0,
    pausedReason: null
  };
}

export interface RouteTickDecision {
  action: 'noop' | 'pause_note' | 'switch_hunt';
  nextRuntime: ScriptRouteRuntime;
  targetHuntSlug?: string;
  targetHuntName?: string;
  buyBeforeSwitch?: boolean;
  logMessage?: string;
}

export function evaluateRouteTick(input: {
  account: AccountRuntimeState;
  novatoMedianLevel: number;
  now: number;
  forceAdvanceStep?: boolean;
}): RouteTickDecision {
  const { account, novatoMedianLevel, now, forceAdvanceStep = false } = input;
  const rt = account.automationRuntime.routeRuntime;

  if (!rt.running || !rt.activeRouteId) {
    return { action: 'noop', nextRuntime: rt };
  }

  // Respect existing safety states: paused death-loop, busy recovery, disconnected, special areas
  if (account.automationRuntime.phase === 'paused_loop') {
    return {
      action: 'pause_note',
      nextRuntime: {
        ...rt,
        pausedReason: 'Pausada pela proteção anti-loop de mortes.'
      }
    };
  }

  if (account.automationRuntime.phase !== 'idle') {
    return { action: 'noop', nextRuntime: rt };
  }

  if (account.telemetry.disconnected) {
    return {
      action: 'pause_note',
      nextRuntime: {
        ...rt,
        pausedReason: 'Aguardando reconexão da conta.'
      }
    };
  }

  if (account.telemetry.inSpecialArea) {
    return {
      action: 'pause_note',
      nextRuntime: {
        ...rt,
        pausedReason: 'Pausada enquanto você está em Boss, Torre, Safari, Casa ou Arena Mística.'
      }
    };
  }

  if (account.telemetry.inPokemonCenter) {
    return {
      action: 'pause_note',
      nextRuntime: {
        ...rt,
        pausedReason: 'No Centro Pokémon — aguardando cura/retorno.'
      }
    };
  }

  if (!forceAdvanceStep && rt.lastActionAt > 0 && now - rt.lastActionAt < ROUTE_MIN_ACTION_GAP_MS) {
    return { action: 'noop', nextRuntime: { ...rt, pausedReason: null } };
  }

  const plan = generateRouteById(rt.activeRouteId as ScriptRouteId, {
    account,
    novatoMedianLevel,
    targetStoneType: rt.targetStoneType,
    now: new Date(now)
  });

  if (!plan || plan.steps.length === 0) {
    return {
      action: 'pause_note',
      nextRuntime: { ...rt, running: false, pausedReason: 'Rota indisponível para o estado atual.' }
    };
  }

  const safeIdx = rt.currentStepIndex % plan.steps.length;
  const currentStep = plan.steps[safeIdx];
  const currentHuntSlug = account.telemetry.huntSlug;

  // Case 1: User clicked "Next step" or timed rotation step expired
  const timerExpired =
    plan.steps.length > 1 && rt.nextSwitchAt !== null && now >= rt.nextSwitchAt;

  if (forceAdvanceStep || timerExpired) {
    const nextIdx = (safeIdx + 1) % plan.steps.length;
    const nextStep = plan.steps[nextIdx];
    const nextDurationMs = Math.max(5, nextStep.durationMin) * 60 * 1000;
    const nextRuntime: ScriptRouteRuntime = {
      ...rt,
      activeRouteName: plan.name,
      currentStepIndex: nextIdx,
      currentStepLabel: nextStep.label,
      currentStepHuntSlug: nextStep.huntSlug,
      currentStepHuntName: nextStep.huntName,
      stepStartedAt: now,
      nextSwitchAt: plan.steps.length > 1 ? now + nextDurationMs : null,
      lastActionAt: now,
      switchesCount: rt.switchesCount + 1,
      pausedReason: null
    };
    return {
      action: 'switch_hunt',
      nextRuntime,
      targetHuntSlug: nextStep.huntSlug,
      targetHuntName: nextStep.huntName,
      buyBeforeSwitch: nextStep.buyBeforeStart,
      logMessage: `[Rota ${plan.name}] Avançando para etapa ${nextIdx + 1}/${plan.steps.length}: ${nextStep.huntName} (Nv ${nextStep.huntLevel} · ${nextStep.reason}).`
    };
  }

  // Case 2: Initial entry into step (first run or account is in another hunt)
  if (rt.lastActionAt === 0) {
    const durationMs = Math.max(5, currentStep.durationMin) * 60 * 1000;
    const nextRuntime: ScriptRouteRuntime = {
      ...rt,
      activeRouteName: plan.name,
      currentStepIndex: safeIdx,
      currentStepLabel: currentStep.label,
      currentStepHuntSlug: currentStep.huntSlug,
      currentStepHuntName: currentStep.huntName,
      stepStartedAt: now,
      nextSwitchAt: plan.steps.length > 1 ? now + durationMs : null,
      lastActionAt: now,
      switchesCount: rt.switchesCount + 1,
      pausedReason: null
    };
    return {
      action: 'switch_hunt',
      nextRuntime,
      targetHuntSlug: currentStep.huntSlug,
      targetHuntName: currentStep.huntName,
      buyBeforeSwitch: currentStep.buyBeforeStart,
      logMessage: `[Rota ${plan.name}] Iniciando etapa "${currentStep.label}" em ${currentStep.huntName} (Nv ${currentStep.huntLevel}).`
    };
  }

  // Case 3: Auto-scale on level-up (if enabled on runtime & step, after dwell period)
  if (
    rt.autoScaleEnabled &&
    currentStep.autoScaleToLevel &&
    now - rt.stepStartedAt >= ROUTE_AUTO_SCALE_DWELL_MS &&
    currentStep.huntSlug !== rt.currentStepHuntSlug &&
    currentStep.huntSlug !== currentHuntSlug
  ) {
    const nextRuntime: ScriptRouteRuntime = {
      ...rt,
      activeRouteName: plan.name,
      currentStepLabel: currentStep.label,
      currentStepHuntSlug: currentStep.huntSlug,
      currentStepHuntName: currentStep.huntName,
      stepStartedAt: now,
      lastActionAt: now,
      switchesCount: rt.switchesCount + 1,
      pausedReason: null
    };
    return {
      action: 'switch_hunt',
      nextRuntime,
      targetHuntSlug: currentStep.huntSlug,
      targetHuntName: currentStep.huntName,
      buyBeforeSwitch: false,
      logMessage: `[Rota ${plan.name}] Auto-escala de nível: subindo para ${currentStep.huntName} (Nv ${currentStep.huntLevel} · ${currentStep.reason}).`
    };
  }

  // Clear stale paused reason when healthy
  if (rt.pausedReason) {
    return { action: 'noop', nextRuntime: { ...rt, pausedReason: null } };
  }

  return { action: 'noop', nextRuntime: rt };
}
