import { CoachTip, PokemonType, ResetTimerInfo } from '../types';
import { getUpcomingResets } from './timers';
import { ALL_TYPES, NOVATO_SHIELD_DEFAULT_MEDIAN } from './types';
import { getNextRegionMilestone, RegionMilestone } from './xp';

export interface LiveCoachInput {
  trainerLevel: number;
  hasVip: boolean;
  xpPerHour?: number | null;
  seasonalType?: PokemonType | null;
  activePokemonTypes?: PokemonType[];
  inPokemonCenter?: boolean;
  disconnected?: boolean;
  novatoMedianLevel?: number;
  now?: Date;
}

export interface LiveCoachOutput {
  primaryAction: CoachTip;
  quickTips: CoachTip[];
  nextMilestone: RegionMilestone | null;
  nextReset: ResetTimerInfo;
}

export function generateLiveCoach(input: LiveCoachInput): LiveCoachOutput {
  const now = input.now ?? new Date();
  const lvl = Math.max(1, Math.floor(input.trainerLevel));
  const median = input.novatoMedianLevel ?? NOVATO_SHIELD_DEFAULT_MEDIAN;
  const resets = getUpcomingResets(now);
  const nextReset = [...resets].sort((a, b) => a.remainingMs - b.remainingMs)[0];
  const nextMilestone = getNextRegionMilestone(lvl, input.xpPerHour);

  const dayMeta = input.seasonalType
    ? ALL_TYPES.find((t) => t.id === input.seasonalType) ?? null
    : null;

  let primaryAction: CoachTip;
  const quickTips: CoachTip[] = [];

  if (input.disconnected) {
    primaryAction = {
      id: 'alert-dc',
      title: 'Sessão pausada / desconectada',
      detail: 'Clique em Jogar aqui na aba do jogo — o servidor segura sua hunt por apenas 90 segundos após cair.',
      severity: 'critical'
    };
  } else if (input.inPokemonCenter) {
    primaryAction = {
      id: 'alert-center',
      title: 'Time no Centro Pokémon',
      detail: 'Cure na Enfermeira Joy e escolha uma hunt vantajosa no Mapa (×2,5 ou ×5,5) para não perder XP/h.',
      severity: 'warn'
    };
  } else if (lvl < 150) {
    primaryAction = {
      id: 'lv-early',
      title: 'Foque no Inicial + 5 Pokémon na equipe',
      detail: `Upe seu inicial como ativo rumo a 150k abates (Ao2) e preencha os 5 slots: os outros 4 ganham +5% XP extra sem dividir o do ativo.${input.hasVip ? ' Com VIP (+50% XP), deixe o Auto-Catch ligado nas hunts de vantagem ×2,5/×5,5.' : ''}`,
      severity: 'action'
    };
  } else if (lvl < 200) {
    primaryAction = {
      id: 'lv-outland-150',
      title: 'Outland 1, PvP e Ginásios liberados',
      detail: 'Comece a farmar Boss Tokens na Outland 1 (1/10.000) e monte suas equipes de PvP Ranqueado e Ginásio (teto de nível inteiro até 150).',
      severity: 'action'
    };
  } else if (lvl < 500) {
    primaryAction = {
      id: 'lv-johto-200',
      title: 'Rumo a Hoenn (Nv 500) e Bosses',
      detail: 'Cace em Johto buscando vantagens ×2,5/×5,5 e junte Boss Tokens para enfrentar os bosses de Kanto/Johto (leve 5 Pokémon no nível do boss para evitar penalidade ×3^déficit).',
      severity: 'action'
    };
  } else if (lvl < 5000) {
    primaryAction = {
      id: 'lv-orre-500',
      title: 'Priorize Z-Move e TM AoE para Orre',
      detail: 'De Hoenn em diante os selvagens têm stats aprimorados: foque em peças de Z-Move/TM AoE nos bosses e suba a Outland conforme seu nível.',
      severity: 'action'
    };
  } else {
    primaryAction = {
      id: 'lv-unova-5000',
      title: 'Unova+ liberada: farm de Ovo Shiny e Sacrifício',
      detail: 'Hunts Nv 5.000+ dropam Fragmento de Ovo Shiny. Use o Sacrifício (nota 3,5+ até Nível 5 = 14d de +20% XP) para acelerar a curva cúbica.',
      severity: 'action'
    };
  }

  // Max 2 concise contextual quick tips
  if (lvl >= 10 && lvl < 150) {
    quickTips.push({
      id: 'tip-multipliers',
      title: 'Empilhe multiplicadores grátis de XP',
      detail: 'Resgate o Passe diário (00h), entre numa Guild com Boost (+10%), vincule Twitch/Kick (+15% cada, multiplicam entre si) e faça Prey grátis às 18h.',
      severity: 'info'
    });
  } else if (lvl >= 150 && lvl < median) {
    quickTips.push({
      id: 'tip-sacrificio',
      title: 'Otimize capturas de Nota 3,5+',
      detail: 'Guarde P4/P5/Shiny na Coleção e acumule notas 3,5+ para resgatar no Sacrifício só no Nível 5 (1.000 pts = 14 dias de +20% XP).',
      severity: 'info'
    });
  } else {
    quickTips.push({
      id: 'tip-torre-semanal',
      title: 'Rotinas que pagam Diamantes/Ovos',
      detail: 'Torre Eterna diária (XP ×5, renova 18h), Showdown toda quarta 20h e Top Catch/PvP até sábado 23:59 BRT.',
      severity: 'info'
    });
  }

  if (lvl < median) {
    quickTips.push({
      id: 'tip-shield-novato',
      title: `Shield do Novato ativo (< Nv ${median})`,
      detail: dayMeta
        ? `Hoje é ${dayMeta.seasonalDay}: selvagens ${dayMeta.labelPt} NÃO ficam 2× mais fortes contra você, mas seus ${dayMeta.labelPt} batem o dobro.`
        : 'Selvagens da tipagem do dia não ficam mais fortes contra você até alcançar a mediana do servidor.',
      severity: 'info'
    });
  } else if (dayMeta) {
    const activeHasDay = input.activePokemonTypes?.includes(dayMeta.id) ?? false;
    quickTips.push({
      id: 'tip-seasonal-vet',
      title: `${dayMeta.seasonalDay} ativo`,
      detail: activeHasDay
        ? `Seu Pokémon ${dayMeta.labelPt} ganha ×2 de stats na hunt hoje.`
        : `Atenção sem Shield: selvagens ${dayMeta.labelPt} têm 2× stats e recebem ×0,25 de dano de outros tipos.`,
      severity: activeHasDay ? 'info' : 'warn'
    });
  }

  return {
    primaryAction,
    quickTips: quickTips.slice(0, 2),
    nextMilestone,
    nextReset
  };
}
