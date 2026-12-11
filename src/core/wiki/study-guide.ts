import { ParsedPokemonSheet, StatBlock } from '../types';
import { calculateRefinoCost } from './pokemon';

export interface PvpRangeInfo {
  tiles: 1 | 2 | 3 | 4;
  label: string;
  gap: number;
}

export interface PokemonBuildStudy {
  pvpRange: PvpRangeInfo | null;
  recommendedZMoveCategory: 'F' | 'E' | null;
  zMoveAdvice: string;
  basicAttackNote: string;
  refinoAdvice: string;
}

export interface StudyModule {
  id: string;
  tag: string;
  title: string;
  summary: string;
  keyPoints: string[];
}

export function calculatePvpRange(baseStats: StatBlock): PvpRangeInfo | null {
  if (
    baseStats.spAtk === undefined ||
    baseStats.atk === undefined ||
    baseStats.hp === undefined
  ) {
    return null;
  }
  const gap = baseStats.spAtk - Math.max(baseStats.atk, baseStats.hp);
  if (gap <= 0) return { tiles: 1, label: 'Corpo a corpo (1 casa)', gap };
  if (gap <= 24) return { tiles: 2, label: 'Distância · 2 casas', gap };
  if (gap <= 49) return { tiles: 3, label: 'Distância · 3 casas', gap };
  return { tiles: 4, label: 'Distância · 4 casas', gap };
}

export function calculateBossTeamPenalty(
  teamLevels: number[],
  bossLevel: number
): { teamStrength: number; deficit: number; damageMultiplier: number } {
  const safeBoss = Math.max(1, bossLevel);
  const teamStrength = teamLevels
    .slice(0, 5)
    .reduce((sum, lvl) => sum + Math.min(1, Math.max(0, lvl) / safeBoss), 0);
  const deficit = Math.max(0, 5 - teamStrength);
  const damageMultiplier = Number((3 ** deficit).toFixed(2));
  return {
    teamStrength: Number(teamStrength.toFixed(2)),
    deficit: Number(deficit.toFixed(2)),
    damageMultiplier
  };
}

export function studyPokemonBuild(sheet: ParsedPokemonSheet): PokemonBuildStudy {
  const base = sheet.baseStats;
  const ivs = sheet.ivs;

  const pvpRange = base ? calculatePvpRange(base) : null;

  let recommendedZMoveCategory: 'F' | 'E' | null = null;
  let zMoveAdvice =
    'O Z-Move nasce Especial (SP.ATK vs SP.DEF). Clique no selo na ficha para trocar para Físico se ATK for maior (cooldown de 5 min).';
  let basicAttackNote =
    'A Investida básica (power 30, 2s) é sempre física (ATK vs DEF) com STAB ×1,5 — Pokémon especiais dependem mais dos golpes e do IV de SPD.';

  const effAtk =
    base?.atk !== undefined
      ? base.atk + 2 * (ivs?.atk ?? 16)
      : ivs?.atk !== undefined
        ? ivs.atk
        : null;
  const effSpAtk =
    base?.spAtk !== undefined
      ? base.spAtk + 2 * (ivs?.spAtk ?? 16)
      : ivs?.spAtk !== undefined
        ? ivs.spAtk
        : null;

  if (effAtk !== null && effSpAtk !== null) {
    if (effAtk > effSpAtk) {
      recommendedZMoveCategory = 'F';
      zMoveAdvice =
        'ATK supera SP.ATK: mude o selo do Z-Move para Físico (F:) para bater com ATK contra DEF.';
      basicAttackNote =
        'Boa notícia: como a Investida básica é sempre física, este Pokémon aproveita bem o ATK entre recargas.';
    } else if (effSpAtk > effAtk) {
      recommendedZMoveCategory = 'E';
      zMoveAdvice =
        'SP.ATK supera ATK: mantenha o Z-Move em Especial (E:) para bater com SP.ATK contra SP.DEF.';
      basicAttackNote =
        'Como a Investida básica é física (ATK vs DEF), este Pokémon depende dos golpes reais e de IV de SPD alto para reduzir recargas.';
    }
  }

  const nextDegree = (sheet.refinoTotal ?? 0) + 1;
  const nextCost = calculateRefinoCost(Math.min(20, nextDegree));
  const refinoAdvice =
    sheet.isLegendary || sheet.isShiny || sheet.potency >= 4
      ? `Vale refinar (+1 custa 500 pedras por stat; grau +${nextDegree} custa ${nextCost.stepCost.toLocaleString('pt-BR')} pedras). O ganho entra na base antes dos multiplicadores. SPD não refina.`
      : 'Economize pedras de refino para um exemplar definitivo (P4/P5, Shiny ou Lendário): cada +1 na base se multiplica até ×24 num Lendário P5 Shiny.';

  return {
    pvpRange,
    recommendedZMoveCategory,
    zMoveAdvice,
    basicAttackNote,
    refinoAdvice
  };
}

export const STUDY_MODULES: ReadonlyArray<StudyModule> = [
  {
    id: 'study-leveling',
    tag: 'Progressão',
    title: 'Rota de Upar (Nv 10 → 150 → 500 → 5.000)',
    summary: 'Como acelerar a curva cúbica usando o Inicial, XP Share grátis e multiplicadores.',
    keyPoints: [
      'O inicial nasce fixo (q=1,6 Épica, IV 27×6 = 162) e nunca sofre trava de +5 níveis. Abates como ativo destravam Ao2 (150k) e TM (300k).',
      'Preencha sempre os 5 slots da equipe: os 4 reservas ganham +5% XP extra criado por cima (o ativo não perde nada).',
      'Todos os boosts de XP se multiplicam (não somam): VIP (×1,5) + XP Boost (×1,5) = ×2,25; some Guild (+10%), Twitch (+15%), Kick (+15%) e Sacrifício (+20%).',
      'Abaixo da mediana (Nv 1.605), o Shield do Novato anula o buff 2× dos selvagens no Dia Sazonal — mas seus Pokémon do tipo do dia continuam batendo o dobro.'
    ]
  },
  {
    id: 'study-combat',
    tag: 'Combate',
    title: 'Vantagem ×5,5, Speed IV e Investida Física',
    summary: 'Por que escolher a hunt certa multiplica seu XP/h mais do que subir 20 níveis.',
    keyPoints: [
      'Na hunt a tabela de tipos é amplificada em 1,5×: super-efetivo ×2 vira ×2,5 e ×4 vira ×5,5; resistido ×0,5 cai para ×0,333 (e ×0,25 vira ×0,167).',
      'Speed base + IV de SPD não aceleram a corrida na hunt: reduzem recarga dos golpes (até -7%) e cortam a Investida de 2,0s até 1,68s (e intervalo entre golpes de 0,9s até 0,58s com IV 32).',
      'A Investida básica (power 30) é sempre física com STAB ×1,5 no 1º tipo da espécie. Atacantes especiais puros dependem de golpes carregados.',
      'Desmaiar na hunt tira 10% do XP do nível atual (a menos que o Boost dos Atrasados esteja ligado) — nunca deixe o time morrer em loop.'
    ]
  },
  {
    id: 'study-economy',
    tag: 'Economia',
    title: 'O que Guardar, Sacrificar, Oferendar ou Vender',
    summary: 'Decisão rápida por nota N=, potência e taxas reais do Mercado.',
    keyPoints: [
      'NPC ignora potência (P1–P5) e trava o bônus de nível no Nv 100. Nunca venda P4/P5, Shiny ou Lendário ao NPC.',
      'Notas 3,5 a 4,0 costumam encalhar no Mercado (pensão 100k/dia + 15% Coins): use no Sacrifício e resgate só no Nível 5 (1.000 pts = 14 dias de +20% XP, mais que o dobro de horas/ponto do Nível 1).',
      'Shiny só pode ser vendido no Mercado em Gemas (nunca Coins). Em Gemas para Pokémon a taxa é por faixa: 13% até 500, 10% até 5.000 e 7,5% acima.',
      'Notas abaixo de 3,5 viram pedra específica na Oferenda (5 Pokémon = 100% pedra; tipo único pinta 20% da fatia).'
    ]
  },
  {
    id: 'study-boss-outland',
    tag: 'Endgame PvE',
    title: 'Outland 1–40, Bosses (×3^déficit) e Torre Eterna',
    summary: 'Quando entrar na Outland, como evitar tomar ×81 de dano nos Bosses e subir a Torre.',
    keyPoints: [
      'Outland abre no Nv 150 e é a única fonte de Boss Token (1/10.000 na Outland 1 até 1/500 na Outland 40), fragmentos de Casa/Bike/Shiny Stone e Osso do Sacrifício. Shiny não rola na Outland.',
      'Nos Bosses, leve SEMPRE 5 Pokémon no nível do boss (ex.: 5× Nv 300 em Kanto). Só 1 Pokémon no nível do boss sofre penalidade ×81 no dano recebido.',
      'Use imunidade a seu favor nos Bosses: um tipo imune aos dois golpes do boss (ex.: Voador contra Groudon Terra) não leva dano.',
      'Na Torre Eterna (renova 18h BRT), cada abate paga XP ×5 e nada cura lá dentro fora a escolha pós-chefe — escolha o andar-alvo que sua equipe aguenta sem poção.'
    ]
  },
  {
    id: 'study-pvp',
    tag: 'PvP & Ginásio',
    title: 'Tabuleiro, Alcance e Passivas (BST ≤ 500)',
    summary: 'Posicionamento no tabuleiro de 30 casas e quando usar Pokémon com passiva.',
    keyPoints: [
      'Alcance no PvP sai dos stats base: folga = SP.ATK − max(ATK, HP). ≤0 = corpo a corpo; 1–24 = 2 casas; 25–49 = 3 casas; ≥50 = 4 casas.',
      '304 espécies finais com BST ≤ 500 (sem Mega e não lendárias) têm passivas exclusivas de PvP (Rain Dance, Rocky Helmet, Burn, Paralyze, Freeze, Recover, etc.).',
      'No Showdown (quarta 20h, teto Nv 150) e no Amador, Shiny, P5 e Lendários são proibidos — montagem e passivas decidem o pódio.',
      'No Ginásio e no PvP Ranqueado o nível conta inteiro até 150 e comprimido acima disso (dobrar o nível rende +37% no Ginásio).'
    ]
  }
];
