import {
  AccountRuntimeState,
  NpcItemId,
  PokemonType,
  ScriptRouteId,
  ScriptRoutePlan,
  ScriptRouteRecommendedItem,
  ScriptRouteStep
} from '../types';
import {
  EnrichedHunt,
  enrichHuntEntry,
  evaluateHuntMatchup,
  FALLBACK_HUNT_CATALOG
} from '../wiki/hunt-meta';
import { ALL_TYPES, NOVATO_SHIELD_DEFAULT_MEDIAN } from '../wiki/types';
import { getNextRegionMilestone, xpTotal } from '../wiki/xp';

export interface RouteGenerationOptions {
  account: AccountRuntimeState;
  novatoMedianLevel?: number;
  targetStoneType?: PokemonType | null;
  now?: Date;
}

interface ScoredHunt {
  hunt: EnrichedHunt;
  offense: number;
  defenseRisk: number;
  seasonalPlayerBoost: boolean;
  seasonalEnemyDanger: boolean;
  score: number;
  reason: string;
}

const STONE_NAME_BY_TYPE: Record<PokemonType, string> = {
  NORMAL: 'Sun Stone',
  FIRE: 'Fire Stone',
  WATER: 'Water Stone',
  GRASS: 'Leaf Stone',
  ELECTRIC: 'Thunder Stone',
  ICE: 'Ice Stone',
  FIGHTING: 'Punch Stone',
  POISON: 'Venom Stone',
  GROUND: 'Earth Stone',
  FLYING: 'Feather Stone',
  PSYCHIC: 'Enigma Stone',
  BUG: 'Cocoon Stone',
  ROCK: 'Rock Stone',
  GHOST: 'Darkness Stone',
  DRAGON: 'Ancient Stone',
  DARK: 'Darkness Stone',
  STEEL: 'Metal Stone',
  FAIRY: 'Heart Stone'
};

function typePt(t: PokemonType): string {
  return ALL_TYPES.find((x) => x.id === t)?.labelPt ?? t;
}

export function getEffectiveActiveTypes(account: AccountRuntimeState): PokemonType[] {
  const wsTypes = account.telemetry.activePokemon?.types ?? [];
  if (wsTypes.length > 0) return wsTypes.slice(0, 2);
  if (account.config.activePokemonTypes.length > 0) {
    return account.config.activePokemonTypes.slice(0, 2);
  }
  if (account.lastPokemon?.types.length) {
    return account.lastPokemon.types.slice(0, 2);
  }
  return ['FIRE'];
}

export function getEffectiveActiveLabel(account: AccountRuntimeState): string {
  if (account.telemetry.activePokemon?.species) {
    const p = account.telemetry.activePokemon;
    const lvlStr = p.level ? ` Nv ${p.level}` : '';
    return `${p.species}${lvlStr} (${p.types.join('/')})`;
  }
  if (account.lastPokemon) {
    return `${account.lastPokemon.species} Nv ${account.lastPokemon.level} (${account.lastPokemon.types.join('/')})`;
  }
  return `Ativo (${getEffectiveActiveTypes(account).join('/')})`;
}

function getPreferredPotionForLevel(level: number): NpcItemId {
  if (level >= 500) return 'golden_potion';
  if (level >= 180) return 'ultimate_potion';
  if (level >= 90) return 'hyper_potion';
  if (level >= 45) return 'ultra_potion';
  if (level >= 20) return 'great_potion';
  return 'small_potion';
}

function buildRecommendedItemsForGoal(
  goal: ScriptRouteId,
  trainerLevel: number
): ScriptRouteRecommendedItem[] {
  const potion = getPreferredPotionForLevel(trainerLevel);
  const revive: NpcItemId = trainerLevel >= 300 ? 'max_revive' : 'revive';

  if (goal === 'kills_grind') {
    return [
      { itemId: potion, minStock: 10, targetStock: 25 },
      { itemId: revive, minStock: 2, targetStock: 5 }
    ];
  }

  if (goal === 'shiny_catch') {
    const ball: NpcItemId =
      trainerLevel >= 80 ? 'ultra_ball' : trainerLevel >= 25 ? 'super_ball' : 'great_ball';
    return [
      { itemId: ball, minStock: 40, targetStock: 150 },
      { itemId: potion, minStock: 15, targetStock: 40 },
      { itemId: revive, minStock: 3, targetStock: 8 }
    ];
  }

  if (goal === 'outland_drops') {
    return [
      { itemId: potion, minStock: 30, targetStock: 100 },
      { itemId: revive, minStock: 10, targetStock: 25 }
    ];
  }

  return [
    { itemId: potion, minStock: 20, targetStock: 60 },
    { itemId: revive, minStock: 5, targetStock: 12 },
    {
      itemId: trainerLevel >= 60 ? 'super_ball' : 'great_ball',
      minStock: 20,
      targetStock: 60
    }
  ];
}

function scoreCandidates(input: {
  hunts: EnrichedHunt[];
  trainerLevel: number;
  playerTypes: PokemonType[];
  seasonalType: PokemonType | null;
  hasNovatoShield: boolean;
  recentDeathsCount: number;
  goal: 'xp' | 'gold' | 'kills' | 'stone' | 'shiny' | 'outland';
  targetStoneType?: PokemonType | null;
}): ScoredHunt[] {
  const {
    hunts,
    trainerLevel,
    playerTypes,
    seasonalType,
    hasNovatoShield,
    recentDeathsCount,
    goal,
    targetStoneType
  } = input;

  // Risk adjustment: if the account died recently, shift target level band safer
  const safetyPenalty = recentDeathsCount >= 2 ? 0.18 : recentDeathsCount === 1 ? 0.08 : 0;

  // Target ideal level fraction of trainerLevel depending on strategy
  const idealRatio =
    goal === 'xp'
      ? Math.max(0.45, (hasNovatoShield ? 0.92 : 0.84) - safetyPenalty)
      : goal === 'gold'
        ? Math.max(0.4, 0.72 - safetyPenalty)
        : goal === 'kills'
          ? 0.32
          : goal === 'shiny'
            ? 0.52
            : goal === 'stone'
              ? Math.max(0.4, 0.72 - safetyPenalty)
              : Math.max(0.55, 0.9 - safetyPenalty);

  const idealLevel = Math.max(1, Math.round(trainerLevel * idealRatio));

  return hunts
    .map((hunt) => {
      const m = evaluateHuntMatchup(playerTypes, hunt.types, seasonalType);
      let score = 0;
      const reasons: string[] = [];

      // 1. Offense matchup (PokeIdle amplified: 5.5x, 2.5x, 1x, 0.333x, 0.167x, 0x)
      if (m.offenseMultiplier >= 5) {
        score += 52;
        reasons.push('dupla fraqueza ×5,5');
      } else if (m.offenseMultiplier >= 2) {
        score += 36;
        reasons.push('vantagem ×2,5');
      } else if (m.offenseMultiplier === 1) {
        score += 10;
      } else if (m.offenseMultiplier > 0) {
        score -= 40;
        reasons.push(`resistente ×${m.offenseMultiplier}`);
      } else {
        score -= 90;
        reasons.push('imunidade ×0');
      }

      // 2. Defense risk (avoid taking ×2.5 / ×5.5 back, especially on AFK routes)
      if (m.defenseRiskMultiplier >= 5) {
        score -= hasNovatoShield ? 28 : 48;
      } else if (m.defenseRiskMultiplier >= 2) {
        score -= hasNovatoShield ? 14 : 28;
      } else if (m.defenseRiskMultiplier <= 0.35) {
        score += 14;
        reasons.push('defesa segura');
      }

      // 3. Seasonal day synergy / danger
      if (m.seasonalEnemyDanger) {
        score -= 22;
        reasons.push('selvagem ×2 (Dia Sazonal)');
      } else if (m.seasonalPlayerBoost) {
        score += 8;
        reasons.push('ativo ×2 (Dia Sazonal)');
      }

      // 4. Level band alignment relative to trainerLevel
      const ratio = hunt.nivel / Math.max(1, trainerLevel);
      const dist = Math.abs(hunt.nivel - idealLevel) / Math.max(10, trainerLevel);

      if (goal === 'xp' || goal === 'outland') {
        // Reward higher unlocked level up to idealRatio; slight penalty above ideal if risky
        score += Math.min(35, ratio * 38);
        score -= dist * 26;
      } else if (goal === 'gold') {
        // Gold scales with level, but clear speed drops if too close to ceiling
        score += Math.min(28, ratio * 32);
        score -= dist * 32;
        if (ratio > 0.9 && m.offenseMultiplier < 2) score -= 20;
        if (hunt.stage === 3) {
          score += 6;
          reasons.push('pedra 0,5% bônus');
        }
      } else if (goal === 'kills') {
        // Fast 1-shot kills: strongly favor lower safe levels + dual-type bestiary value
        score += Math.max(0, 30 - dist * 40);
        if (ratio > 0.65) score -= 28;
        if (hunt.types.length === 2) {
          score += 12;
          reasons.push('2 tipos no Bestiário');
        }
      } else if (goal === 'shiny') {
        // Shiny rolls on ball throw: stage 1 has highest base catch rate + fast clear speed
        if (hunt.stage === 1) {
          score += 24;
          reasons.push('1ª evolução (maior taxa captura)');
        } else if (hunt.stage === 2) {
          score += 8;
        }
        score += Math.max(0, 20 - dist * 30);
        if (ratio > 0.78) score -= 18;
      } else if (goal === 'stone') {
        // Wiki: 3rd/final = 0.5%, 2nd = 0.35%, 1st = 0.2%
        if (hunt.stage === 3) {
          score += 34;
          reasons.push('drop pedra 0,5%');
        } else if (hunt.stage === 2) {
          score += 18;
          reasons.push('drop pedra 0,35%');
        } else {
          score += 6;
          reasons.push('drop pedra 0,2%');
        }
        if (targetStoneType && hunt.types.includes(targetStoneType)) {
          score += 40;
          reasons.push(STONE_NAME_BY_TYPE[targetStoneType]);
        }
        score -= dist * 16;
      }

      return {
        hunt,
        offense: m.offenseMultiplier,
        defenseRisk: m.defenseRiskMultiplier,
        seasonalPlayerBoost: m.seasonalPlayerBoost,
        seasonalEnemyDanger: m.seasonalEnemyDanger,
        score,
        reason: reasons.length > 0 ? reasons.slice(0, 2).join(' · ') : `Nv ${hunt.nivel} (${hunt.region})`
      };
    })
    .sort((a, b) => b.score - a.score || b.hunt.nivel - a.hunt.nivel);
}

function toRouteStep(
  id: string,
  label: string,
  picked: ScoredHunt,
  durationMin: number,
  autoScaleToLevel: boolean,
  buyBeforeStart: boolean
): ScriptRouteStep {
  return {
    id,
    label,
    huntSlug: picked.hunt.slug,
    huntName: picked.hunt.nome,
    huntLevel: picked.hunt.nivel,
    huntTypes: picked.hunt.types,
    region: picked.hunt.region,
    isOutland: picked.hunt.isOutland,
    offenseMultiplier: picked.offense,
    defenseRiskMultiplier: picked.defenseRisk,
    durationMin,
    autoScaleToLevel,
    buyBeforeStart,
    reason: picked.reason
  };
}

export function generateAccountRoutes(options: RouteGenerationOptions): ScriptRoutePlan[] {
  const {
    account,
    novatoMedianLevel = NOVATO_SHIELD_DEFAULT_MEDIAN,
    targetStoneType = null,
    now = new Date()
  } = options;

  const trainerLevel = Math.max(1, account.telemetry.trainerLevel ?? account.config.manualLevel);
  const activeTypes = getEffectiveActiveTypes(account);
  const activeLabel = getEffectiveActiveLabel(account);
  const seasonalType = account.telemetry.seasonalType;
  const hasNovatoShield = trainerLevel < novatoMedianLevel;
  const recentDeathsCount = account.automationRuntime.recentDeathTimestamps.filter(
    (ts) => now.getTime() - ts <= 5 * 60 * 1000
  ).length;

  const usingLiveCatalog = account.automationRuntime.availableHunts.length > 0;
  const rawCatalog = usingLiveCatalog
    ? account.automationRuntime.availableHunts
    : FALLBACK_HUNT_CATALOG;

  const enrichedAll = rawCatalog.map(enrichHuntEntry);
  const unlockedAll = enrichedAll.filter((h) => h.nivel <= trainerLevel);
  const unlockedNormal = unlockedAll.filter((h) => !h.isOutland);
  const unlockedOutland = unlockedAll.filter((h) => h.isOutland);

  // Fallback safeguard if a catalog had only hunts above level 1
  const safeNormalPool =
    unlockedNormal.length > 0
      ? unlockedNormal
      : [...enrichedAll].filter((h) => !h.isOutland).sort((a, b) => a.nivel - b.nivel).slice(0, 3);

  const primaryStoneType: PokemonType = targetStoneType ?? activeTypes[0] ?? 'FIRE';
  const stoneName = STONE_NAME_BY_TYPE[primaryStoneType];
  const milestone = getNextRegionMilestone(trainerLevel, account.telemetry.xpPerHour);

  // Score pools for each strategic objective
  const xpRanked = scoreCandidates({
    hunts: safeNormalPool,
    trainerLevel,
    playerTypes: activeTypes,
    seasonalType,
    hasNovatoShield,
    recentDeathsCount,
    goal: 'xp'
  });

  const goldRanked = scoreCandidates({
    hunts: safeNormalPool,
    trainerLevel,
    playerTypes: activeTypes,
    seasonalType,
    hasNovatoShield,
    recentDeathsCount,
    goal: 'gold'
  });

  const killsRanked = scoreCandidates({
    hunts: safeNormalPool,
    trainerLevel,
    playerTypes: activeTypes,
    seasonalType,
    hasNovatoShield,
    recentDeathsCount,
    goal: 'kills'
  });

  const shinyRanked = scoreCandidates({
    hunts: safeNormalPool,
    trainerLevel,
    playerTypes: activeTypes,
    seasonalType,
    hasNovatoShield,
    recentDeathsCount,
    goal: 'shiny'
  });

  const stonePool = safeNormalPool.filter((h) => h.types.includes(primaryStoneType));
  const stoneRanked = scoreCandidates({
    hunts: stonePool.length > 0 ? stonePool : safeNormalPool,
    trainerLevel,
    playerTypes: activeTypes,
    seasonalType,
    hasNovatoShield,
    recentDeathsCount,
    goal: 'stone',
    targetStoneType: primaryStoneType
  });

  const outlandRanked = scoreCandidates({
    hunts: unlockedOutland,
    trainerLevel,
    playerTypes: activeTypes,
    seasonalType,
    hasNovatoShield,
    recentDeathsCount,
    goal: 'outland'
  });

  const bestXp = xpRanked[0];
  const altXp = xpRanked[1] ?? bestXp;
  const bestGold = goldRanked[0] ?? bestXp;
  const altGold = goldRanked[1] ?? bestGold;
  const bestKills1 = killsRanked[0] ?? bestXp;
  const bestKills2 = killsRanked.find((c) => c.hunt.slug !== bestKills1.hunt.slug) ?? bestKills1;
  const bestShiny1 = shinyRanked[0] ?? bestXp;
  const bestShiny2 = shinyRanked.find((c) => c.hunt.slug !== bestShiny1.hunt.slug) ?? bestShiny1;
  const bestStone = stoneRanked[0] ?? bestXp;

  const commonWarnings: string[] = [];
  if (!usingLiveCatalog) {
    commonWarnings.push(
      'Usando catálogo base da Wiki — abra a aba da conta no jogo para sincronizar todas as hunts reais do servidor.'
    );
  }
  if (recentDeathsCount > 0) {
    commonWarnings.push(
      `${recentDeathsCount} morte(s) recente(s) detectada(s): o Agente ajustou automaticamente as rotas para faixas mais seguras.`
    );
  }

  const routes: ScriptRoutePlan[] = [];

  // 1. XP Rush (Progressão & Auto-Escala)
  routes.push({
    id: 'xp_rush',
    name: 'Rush de XP (Subir Nível)',
    tagline: 'Foco máximo em XP/h com vantagem elemental e auto-escala ao subir de nível.',
    badge: trainerLevel < 150 ? 'Recomendada' : 'Progressão',
    unlocked: true,
    usingLiveCatalog,
    suitabilityScore: trainerLevel < 150 ? 98 : 90,
    summary: `Prioriza hunts liberadas até Nv ${trainerLevel} com vantagem ×2,5/×5,5 para ${activeLabel}, sem risco de wipe (−10% XP).`,
    rationale: [
      `Conta Nv ${trainerLevel}${account.config.hasVip ? ' com VIP (+50% XP)' : ''}${hasNovatoShield ? ` e Shield do Novato ativo (< ${novatoMedianLevel})` : ''}.`,
      milestone
        ? `Rumo a ${milestone.region} (Nv ${milestone.targetLevel.toLocaleString('pt-BR')}): faltam ${milestone.xpRemaining.toLocaleString('pt-BR')} XP.`
        : 'Paldea já desbloqueada — foco em escalar XP com zero mortes.',
      'Meta da comunidade: velocidade de abate (1–2 golpes) sem morrer supera forçar hunts altas onde o time toma wipe.'
    ],
    warnings: [...commonWarnings],
    steps: [
      toRouteStep('xp-main', 'Hunt principal de XP', bestXp, 40, true, true),
      ...(altXp.hunt.slug !== bestXp.hunt.slug
        ? [toRouteStep('xp-alt', 'Variação segura de XP', altXp, 20, true, false)]
        : [])
    ],
    recommendedItems: buildRecommendedItemsForGoal('xp_rush', trainerLevel),
    sources: ['Wiki: Níveis e XP', 'Wiki: Tipos e Combate', 'Meta Comunidade: Early/Mid XP Rush']
  });

  // 2. Gold Farm (Lucro Líquido / Clear Speed)
  routes.push({
    id: 'gold_farm',
    name: 'Farm de Gold (Coins/h)',
    tagline: 'Clear speed máximo com gasto mínimo de poções para encher a bolsa.',
    badge: 'Lucro',
    unlocked: true,
    usingLiveCatalog,
    suitabilityScore:
      account.telemetry.currentGold !== null && account.telemetry.currentGold < 20_000 ? 96 : 86,
    summary: `Caça na faixa segura (~55%–85% do Nv ${trainerLevel}) com vantagem elemental para maximizar ouro líquido/hora.`,
    rationale: [
      'O ouro por abate escala com o nível do selvagem, mas o lucro real cai se o time gastar muito em poções (pokeidle.blog.br).',
      `Seleciona ${bestGold.hunt.nome} (Nv ${bestGold.hunt.nivel}) onde ${activeLabel} limpa rápido com ${bestGold.reason}.`,
      'Respeita rigorosamente seu teto maxGoldToSpend e o piso minGoldToKeep antes de qualquer compra NPC.'
    ],
    warnings: [...commonWarnings],
    steps: [
      toRouteStep('gold-1', 'Farm principal de Gold', bestGold, 35, true, true),
      ...(altGold.hunt.slug !== bestGold.hunt.slug
        ? [toRouteStep('gold-2', 'Rotação secundária Gold', altGold, 25, false, false)]
        : [])
    ],
    recommendedItems: buildRecommendedItemsForGoal('gold_farm', trainerLevel),
    sources: ['Wiki: Combate e Loot', 'Meta Comunidade: Gold & Clear Speed (pokeidle.blog.br)']
  });

  // 3. Kills Grind (Habilidades do Inicial 150k/300k & Bestiário)
  routes.push({
    id: 'kills_grind',
    name: 'Grind de Abates (Ao2 / Bestiário)',
    tagline: 'One-shot constante para farmar 150k/300k do inicial e 25k/50k/100k do Bestiário.',
    badge: '1-Shot',
    unlocked: true,
    usingLiveCatalog,
    suitabilityScore: trainerLevel >= 20 ? 84 : 74,
    summary:
      'Desce para hunts de abate instantâneo (zero poção) priorizando espécies de 2 tipos que contam em dobro no Bestiário.',
    rationale: [
      'Wiki: Habilidades do Inicial liberam Ao2 em 150.000 abates e TM em 300.000 abates — todo abate como ativo conta, independente do nível da hunt.',
      'Wiki: Bestiário soma +0,05% (25k), +0,15% (50k) e +0,50% (100k) de dano permanente contra cada tipagem da espécie.',
      'Rotaciona entre 2 alvos de abate rápido para empilhar degraus do Bestiário sem gastar Gold em cura.'
    ],
    warnings: [...commonWarnings],
    steps: [
      toRouteStep('kills-1', 'Alvo 1 (1-shot / Bestiário)', bestKills1, 30, false, false),
      ...(bestKills2.hunt.slug !== bestKills1.hunt.slug
        ? [toRouteStep('kills-2', 'Alvo 2 (Bestiário)', bestKills2, 30, false, false)]
        : [])
    ],
    recommendedItems: buildRecommendedItemsForGoal('kills_grind', trainerLevel),
    sources: ['Wiki: Habilidades do Inicial', 'Wiki: Bestiário', 'Meta Comunidade: Grind de Abates']
  });

  // 4. Stone Farm (Pedras de Evolução & Refino +N)
  routes.push({
    id: 'stone_farm',
    name: `Farm de Pedra (${stoneName})`,
    tagline: `Prioriza 3ª/2ª evolução do tipo ${typePt(primaryStoneType)} para drop máximo de pedra.`,
    badge: typePt(primaryStoneType),
    unlocked: true,
    usingLiveCatalog,
    suitabilityScore: stonePool.length > 0 ? 82 : 62,
    summary: `Foca em hunts de ${typePt(primaryStoneType)} (0,5% forma final · 0,35% 2ª · 0,2% 1ª) para evoluir ou refinar (+N).`,
    rationale: [
      `Wiki: selvagens só dropam a pedra dos próprios tipos — ${typePt(primaryStoneType)} dropa ${stoneName}.`,
      stonePool.length > 0
        ? `Melhor hunt liberada de ${typePt(primaryStoneType)}: ${bestStone.hunt.nome} (Nv ${bestStone.hunt.nivel}, chance base ${bestStone.hunt.stoneDropChancePct.toFixed(2).replace('.', ',')}%).`
        : `Nenhuma hunt de ${typePt(primaryStoneType)} liberada ainda até Nv ${trainerLevel} — use a Oferenda (5 Pokémon do mesmo tipo = 100% pedra).`,
      'Combine os drops da rota com a Oferenda na Mochila usando os Pokémon do Depot do mesmo tipo.'
    ],
    warnings:
      stonePool.length === 0
        ? [
            ...commonWarnings,
            `Ainda não há hunt do tipo ${typePt(primaryStoneType)} liberada no Nv ${trainerLevel}; exibindo alternativa mais segura.`
          ]
        : [...commonWarnings],
    steps: [toRouteStep('stone-1', `Farm ${stoneName}`, bestStone, 45, false, true)],
    recommendedItems: buildRecommendedItemsForGoal('stone_farm', trainerLevel),
    sources: ['Wiki: Evolução e Pedras', 'Wiki: Refino e Oferenda']
  });

  // 5. Shiny & Catch Route
  routes.push({
    id: 'shiny_catch',
    name: 'Caça Shiny & Captura (ROI)',
    tagline: 'Hunts normais de 1ª evolução com alta taxa de corpos/h (nunca Outland).',
    badge: 'Shiny',
    unlocked: true,
    usingLiveCatalog,
    suitabilityScore: account.config.hasVip ? 88 : 70,
    summary:
      'Maximiza arremessos/hora em 1ª evolução (maior taxa base de captura) para rolar Shiny 1/24.000 (1/12.000 c/ Boost).',
    rationale: [
      'Wiki: o brilho Shiny (1/24.000) é sorteado no arremesso da bola e NUNCA acontece na Outland.',
      account.config.hasVip
        ? 'Sua conta tem VIP (Auto-Catch ativo): combine com Twitch (+15%) e Kick (+15%) para multiplicar a taxa.'
        : 'Sem VIP o arremesso é manual; ainda assim, espécies de 1ª evolução garantem o melhor ROI por Pokébola.',
      'Reabastece Pokébolas automaticamente respeitando seu teto de Gold.'
    ],
    warnings: [...commonWarnings],
    steps: [
      toRouteStep('shiny-1', 'Hunt Shiny #1 (1ª evolução)', bestShiny1, 35, false, true),
      ...(bestShiny2.hunt.slug !== bestShiny1.hunt.slug
        ? [toRouteStep('shiny-2', 'Hunt Shiny #2 (1ª evolução)', bestShiny2, 25, false, true)]
        : [])
    ],
    recommendedItems: buildRecommendedItemsForGoal('shiny_catch', trainerLevel),
    sources: ['Wiki: Shiny e Captura', 'Meta Comunidade: Caça Shiny & Mercado']
  });

  // 6. Outland Rare Drops (Nv 150+)
  const outlandUnlocked = trainerLevel >= 150;
  const xpTo150 = outlandUnlocked
    ? 0
    : Math.max(0, xpTotal(150) - xpTotal(trainerLevel));
  const bestOutland = outlandRanked[0] ?? bestXp;

  routes.push({
    id: 'outland_drops',
    name: 'Outland (Drops Raros & Mercado)',
    tagline: 'Boss Token, Frag. Chave, Frag. Shiny Stone, Frag. Bicicleta e Osso do Sacrifício.',
    badge: outlandUnlocked ? 'Nv 150+' : 'Bloqueada (Nv 150)',
    unlocked: outlandUnlocked,
    lockReason: outlandUnlocked
      ? undefined
      : `Faltam ${150 - trainerLevel} níveis (${xpTo150.toLocaleString('pt-BR')} XP) para abrir Outland. Use "Rush de XP" primeiro!`,
    usingLiveCatalog,
    suitabilityScore: outlandUnlocked ? 92 : 30,
    summary: outlandUnlocked
      ? `Foca na Outland mais alta segura (${bestOutland.hunt.nome} Nv ${bestOutland.hunt.nivel}) para multiplicar os 5 drops raros.`
      : 'Rota liberada no Nv 150 do treinador — enquanto isso, execute Rush de XP.',
    rationale: [
      'Wiki: Outland é a ÚNICA fonte dos 5 drops de mercado (Boss Token, Frag. Chave, Frag. Shiny Stone, Frag. Bicicleta, Osso).',
      'Degraus maiores na Outland multiplicam as chances de drop em até ×20 (combine com Loot Boost).',
      'Atenção: na Outland NÃO nasce Shiny, variantes não evoluem e Ao2 do inicial não funciona (só TM AoE).'
    ],
    warnings: outlandUnlocked
      ? [...commonWarnings]
      : [
          `Bloqueada no Nv ${trainerLevel}: falta chegar ao Nv 150 para entrar na Outland.`,
          ...commonWarnings
        ],
    steps: outlandUnlocked
      ? [toRouteStep('outland-1', 'Outland principal (Drops)', bestOutland, 60, true, true)]
      : [toRouteStep('outland-bridge', 'Ponte XP até Nv 150', bestXp, 45, true, true)],
    recommendedItems: buildRecommendedItemsForGoal('outland_drops', trainerLevel),
    sources: ['Wiki: Outland', 'Meta Comunidade: Economia Outland vs Shiny']
  });

  // 7. Smart Multi-Stage Rotation (Full Script Routine!)
  const smartSteps: ScriptRouteStep[] = [
    toRouteStep('rot-xp', 'Bloco 1 · XP Rush (auto-escala)', bestXp, 35, true, true),
    toRouteStep(
      'rot-gold',
      outlandUnlocked ? 'Bloco 2 · Outland Drops / Gold' : 'Bloco 2 · Gold & Lucro',
      outlandUnlocked && outlandRanked.length > 0 ? bestOutland : bestGold,
      20,
      false,
      true
    ),
    toRouteStep('rot-kills', 'Bloco 3 · Abates (Ao2 / Bestiário)', bestKills1, 15, false, false)
  ];

  routes.push({
    id: 'smart_rotation',
    name: 'Rotação Inteligente (Multi-Etapas)',
    tagline: 'Ciclo automático XP → Gold/Outland → Abates respeitando cooldown e segurança.',
    badge: 'Completa',
    unlocked: true,
    usingLiveCatalog,
    suitabilityScore: 95,
    summary:
      'Alterna automaticamente entre progressão de XP, lucro (Gold ou Outland) e grind de abates sem precisar mexer no jogo.',
    rationale: [
      'Mantém a conta evoluindo de nível (com auto-escala ao upar), sem deixar a bolsa zerar e somando abates para Ao2 (150k) e Bestiário.',
      'Respeita a espera oficial de 10s entre trocas de área e pausa automaticamente se você entrar em Boss, Torre, Safari ou Arena Mística.',
      'Integrada com a Cura Automática + Compras NPC via Script WS + Proteção Anti-Loop.'
    ],
    warnings: [...commonWarnings],
    steps: smartSteps,
    recommendedItems: buildRecommendedItemsForGoal('smart_rotation', trainerLevel),
    sources: [
      'Wiki: Mapa, Combate e Cooldown (10s)',
      'Meta Comunidade: Rotina Híbrida de Progressão'
    ]
  });

  return routes.sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.suitabilityScore - a.suitabilityScore);
}

export function generateRouteById(
  routeId: ScriptRouteId,
  options: RouteGenerationOptions
): ScriptRoutePlan | null {
  return generateAccountRoutes(options).find((r) => r.id === routeId) ?? null;
}

export function formatRoutesSummaryForCoach(options: RouteGenerationOptions): string {
  const routes = generateAccountRoutes(options);
  const lvl = Math.max(1, options.account.telemetry.trainerLevel ?? options.account.config.manualLevel);
  const active = getEffectiveActiveLabel(options.account);
  const top3 = routes.filter((r) => r.unlocked).slice(0, 3);

  const lines = [
    `**Rotas Script montadas para ${options.account.config.name} (Nv ${lvl} · ${active}):**`
  ];
  for (const r of top3) {
    const first = r.steps[0];
    const effStr = first
      ? ` · ${first.huntName} (Nv ${first.huntLevel}, ×${first.offenseMultiplier})`
      : '';
    lines.push(`- **${r.name}** (${r.badge}): ${r.tagline}${effStr}`);
  }
  lines.push(
    'Abra a aba **Automação → Rotas Script** na barra lateral para ativar qualquer uma dessas rotas em 1 clique via Script WS.'
  );
  return lines.join('\n');
}
