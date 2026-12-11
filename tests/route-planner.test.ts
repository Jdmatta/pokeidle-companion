import { describe, expect, it } from 'vitest';
import { createInitialAutomationRuntime } from '../src/core/automation/recovery-machine';
import { createDefaultAutomationConfig } from '../src/core/automation/restock-planner';
import {
  generateAccountRoutes,
  generateRouteById
} from '../src/core/automation/route-planner';
import {
  createStartedRouteRuntime,
  evaluateRouteTick,
  ROUTE_AUTO_SCALE_DWELL_MS
} from '../src/core/automation/route-runner';
import { answerLocallyWithWiki } from '../src/core/coach/agent-engine';
import { searchCommunityMeta } from '../src/core/coach/community-meta';
import { AccountRuntimeState, HuntCatalogEntry, PokemonType } from '../src/core/types';

function makeTestAccount(opts: {
  level: number;
  types: PokemonType[];
  species?: string;
  hunts?: HuntCatalogEntry[];
  seasonalType?: PokemonType | null;
  inSpecialArea?: boolean;
  recentDeaths?: number[];
}): AccountRuntimeState {
  const autoRt = createInitialAutomationRuntime();
  autoRt.wsConnected = true;
  autoRt.availableHunts = opts.hunts ?? [
    { slug: 'caterpie', nome: 'Caterpie', nivel: 1 },
    { slug: 'metapod', nome: 'Metapod', nivel: 10 },
    { slug: 'oddish', nome: 'Oddish', nivel: 12 },
    { slug: 'geodude', nome: 'Geodude', nivel: 15 },
    { slug: 'diglett', nome: 'Diglett', nivel: 18 },
    { slug: 'poliwag', nome: 'Poliwag', nivel: 22 },
    { slug: 'vulpix', nome: 'Vulpix', nivel: 26 },
    { slug: 'weepinbell', nome: 'Weepinbell', nivel: 35 },
    { slug: 'onix', nome: 'Onix', nivel: 40 },
    { slug: 'victreebel', nome: 'Victreebel', nivel: 85 },
    { slug: 'gyarados', nome: 'Gyarados', nivel: 125 },
    { slug: 'outland-ancient-pupitar', nome: 'Ancient Pupitar (Outland)', nivel: 150, isOutland: true },
    { slug: 'chikorita', nome: 'Chikorita', nivel: 200 }
  ];
  autoRt.recentDeathTimestamps = opts.recentDeaths ?? [];

  return {
    config: {
      id: 'acc-1',
      name: 'Conta Main',
      manualLevel: opts.level,
      hasVip: true,
      activePokemonTypes: opts.types,
      automation: createDefaultAutomationConfig()
    },
    telemetry: {
      trainerLevel: opts.level,
      currentGold: 35_000,
      inventory: { small_potion: 20, revive: 5 },
      liveBonuses: { twitch: null, kick: null },
      activePokemon: opts.species
        ? { species: opts.species, level: opts.level, types: opts.types }
        : null,
      huntName: 'Caterpie',
      huntSlug: 'caterpie',
      huntLevel: 1,
      xpPerHour: 20_000,
      goldPerHour: 8_000,
      killsPerHour: 180,
      seasonalDayName: opts.seasonalType ?? null,
      seasonalType: opts.seasonalType ?? null,
      inPokemonCenter: false,
      inSpecialArea: opts.inSpecialArea ?? false,
      disconnected: false,
      shiniesSeenSession: null,
      shiniesCaughtSession: null,
      updatedAt: Date.now()
    },
    automationRuntime: autoRt,
    lastPokemon: null,
    pokemonHistory: [],
    status: 'hunting',
    isLoaded: true,
    memoryMb: 120
  };
}

describe('Adaptive Script Route Planner', () => {
  it('generates 7 personalized routes and never picks locked hunts above trainer level', () => {
    const acc = makeTestAccount({ level: 15, types: ['FIRE'], species: 'Charmander' });
    const routes = generateAccountRoutes({ account: acc, novatoMedianLevel: 1605 });

    expect(routes).toHaveLength(7);
    for (const r of routes) {
      if (r.unlocked) {
        for (const step of r.steps) {
          expect(step.huntLevel).toBeLessThanOrEqual(15);
        }
      }
    }

    const outland = routes.find((r) => r.id === 'outland_drops');
    expect(outland?.unlocked).toBe(false);
    expect(outland?.lockReason).toMatch(/135 níveis.*Outland/i);
  });

  it('adapts XP Rush hunts to active Pokémon elemental matchups (FIRE vs WATER)', () => {
    const fireAcc = makeTestAccount({ level: 40, types: ['FIRE'], species: 'Charmeleon' });
    const waterAcc = makeTestAccount({ level: 40, types: ['WATER'], species: 'Wartortle' });

    const fireXp = generateRouteById('xp_rush', { account: fireAcc, novatoMedianLevel: 1605 });
    const waterXp = generateRouteById('xp_rush', { account: waterAcc, novatoMedianLevel: 1605 });

    // FIRE gets ×2.5 against GRASS/BUG (Weepinbell Nv 35) and avoids Onix/Geodude
    expect(fireXp?.steps[0].huntSlug).toBe('weepinbell');
    expect(fireXp?.steps[0].offenseMultiplier).toBeGreaterThanOrEqual(2.5);

    // WATER gets ×5.5 against ROCK/GROUND (Onix Nv 40 or Geodude)
    expect(['onix', 'geodude', 'diglett', 'vulpix']).toContain(waterXp?.steps[0].huntSlug);
    expect(waterXp?.steps[0].offenseMultiplier).toBeGreaterThanOrEqual(2.5);
  });

  it('unlocks Outland Drops at level 150+ while keeping Shiny route strictly outside Outland', () => {
    const midAcc = makeTestAccount({ level: 180, types: ['WATER'], species: 'Blastoise' });

    const outland = generateRouteById('outland_drops', { account: midAcc });
    expect(outland?.unlocked).toBe(true);
    expect(outland?.steps[0].isOutland).toBe(true);
    expect(outland?.steps[0].huntSlug).toBe('outland-ancient-pupitar');

    const shiny = generateRouteById('shiny_catch', { account: midAcc });
    expect(shiny?.unlocked).toBe(true);
    for (const step of shiny?.steps ?? []) {
      expect(step.isOutland).toBe(false);
    }
  });

  it('prioritizes higher-stage stone drops (0.5%) matching the selected target stone type', () => {
    const acc = makeTestAccount({ level: 100, types: ['FIRE'], species: 'Charizard' });
    const grassStone = generateRouteById('stone_farm', {
      account: acc,
      targetStoneType: 'GRASS'
    });

    // Victreebel (stage 3 = 0.5% Leaf Stone, Grass/Poison, ×2.5 for Fire) beats Oddish/Weepinbell
    expect(grassStone?.steps[0].huntSlug).toBe('victreebel');
    expect(grassStone?.name).toContain('Leaf Stone');
  });
});

describe('Script Route Runner State Machine', () => {
  it('starts route, pauses in special areas, advances steps, and auto-scales on level-up', () => {
    const t0 = 1_700_000_000_000;
    const acc = makeTestAccount({ level: 12, types: ['FIRE'], species: 'Charmander' });
    const plan = generateRouteById('smart_rotation', { account: acc, now: new Date(t0) })!;
    acc.automationRuntime.routeRuntime = createStartedRouteRuntime({
      plan,
      autoScaleEnabled: true,
      targetStoneType: null,
      now: t0
    });

    // First tick dispatches entry into step 0
    const first = evaluateRouteTick({ account: acc, novatoMedianLevel: 1605, now: t0 + 1000 });
    expect(first.action).toBe('switch_hunt');
    expect(first.targetHuntSlug).toBe(plan.steps[0].huntSlug);
    acc.automationRuntime.routeRuntime = first.nextRuntime;
    acc.telemetry.huntSlug = first.targetHuntSlug ?? null;

    // Pauses cleanly if user enters Boss / Torre / Safari / Arena Mística
    acc.telemetry.inSpecialArea = true;
    const specialTick = evaluateRouteTick({
      account: acc,
      novatoMedianLevel: 1605,
      now: t0 + 25_000
    });
    expect(specialTick.action).toBe('pause_note');
    expect(specialTick.nextRuntime.pausedReason).toMatch(/Boss|Torre|Safari/i);
    acc.telemetry.inSpecialArea = false;

    // Auto-scales when trainer levels up to 36 after dwell time (unlocks Weepinbell Nv 35)
    acc.telemetry.trainerLevel = 36;
    const scaleTick = evaluateRouteTick({
      account: acc,
      novatoMedianLevel: 1605,
      now: t0 + ROUTE_AUTO_SCALE_DWELL_MS + 5_000
    });
    expect(scaleTick.action).toBe('switch_hunt');
    expect(scaleTick.targetHuntSlug).toBe('weepinbell');
    acc.automationRuntime.routeRuntime = scaleTick.nextRuntime;

    // Manual advance moves cleanly to step 1 (Bloco 2)
    const adv = evaluateRouteTick({
      account: acc,
      novatoMedianLevel: 1605,
      now: t0 + ROUTE_AUTO_SCALE_DWELL_MS + 10_000,
      forceAdvanceStep: true
    });
    expect(adv.action).toBe('switch_hunt');
    expect(adv.nextRuntime.currentStepIndex).toBe(1);
  });
});

describe('Specialist Agent (Wiki + Community Meta + Adaptive Routes)', () => {
  it('returns personalized routes, verified community meta, and optional web snippets', () => {
    const acc = makeTestAccount({ level: 15, types: ['FIRE'], species: 'Charmander' });
    const meta = searchCommunityMeta('melhor rota farm gold xp kanto', 15, 2);
    expect(meta.length).toBeGreaterThan(0);

    const reply = answerLocallyWithWiki(
      'Monte uma rota de Farm e Grind para minha conta',
      acc,
      1605,
      new Date(),
      [
        {
          title: 'Guia PokeIdle.io Early Game',
          snippet: 'Foque em vantagem elemental para subir rapido sem morrer.',
          url: 'https://pokeidle.blog.br/guia',
          source: 'PokeIdle Blog BR'
        }
      ]
    );

    expect(reply.content).toContain('Rotas Script montadas para Conta Main');
    expect(reply.content).toContain('PokeIdle Blog BR');
    expect(reply.sources.some((s) => s.startsWith('Meta:'))).toBe(true);
    expect(reply.sources.some((s) => s.startsWith('Web ('))).toBe(true);
  });
});
