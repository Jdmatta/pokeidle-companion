import {
  formatRoutesSummaryForCoach,
  getEffectiveActiveLabel,
  getEffectiveActiveTypes
} from '../automation/route-planner';
import {
  AccountRuntimeState,
  CoachAiProvider,
  CoachChatMessage
} from '../types';
import { calculateCaptureTable } from '../wiki/capture';
import { generateLiveCoach } from '../wiki/coach';
import { getActiveLiveBonusSummary } from '../wiki/lives';
import { analyzePokemon } from '../wiki/pokemon';
import { studyPokemonBuild } from '../wiki/study-guide';
import { formatCountdown, getUpcomingResets } from '../wiki/timers';
import { ALL_TYPES, recommendHuntMatchups } from '../wiki/types';
import { searchWiki, summarizeWikiExcerpt, WikiSearchHit } from '../wiki/wiki-search';
import { getNextRegionMilestone } from '../wiki/xp';
import { CommunityMetaGuide, searchCommunityMeta } from './community-meta';

export interface ExternalWebSnippet {
  title: string;
  snippet: string;
  url: string;
  source: string;
}

export const DEFAULT_AI_MODELS: Record<CoachAiProvider, string> = {
  local: 'wiki-rag',
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  ollama: 'llama3.1'
};

export const DEFAULT_OLLAMA_URL = 'http://localhost:11434';

export function isAllowedOllamaUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  } catch {
    return false;
  }
}

export function buildLiveAccountContext(
  account: AccountRuntimeState,
  novatoMedianLevel: number,
  now: Date = new Date()
): string {
  const lvl = account.telemetry.trainerLevel ?? account.config.manualLevel;
  const milestone = getNextRegionMilestone(lvl, account.telemetry.xpPerHour);
  const activeTypes = getEffectiveActiveTypes(account);
  const activeLabel = getEffectiveActiveLabel(account);
  const matchup = recommendHuntMatchups(
    [...activeTypes],
    account.telemetry.seasonalType,
    lvl,
    novatoMedianLevel
  );
  const liveSummary = getActiveLiveBonusSummary(account.telemetry.liveBonuses, now.getTime());
  const nextReset = [...getUpcomingResets(now)].sort((a, b) => a.remainingMs - b.remainingMs)[0];

  const strongLabels = matchup.strongTargets
    .slice(0, 8)
    .map((id) => ALL_TYPES.find((t) => t.id === id)?.labelPt ?? id)
    .join(', ');
  const avoidLabels = matchup.avoidTargets
    .slice(0, 6)
    .map((id) => ALL_TYPES.find((t) => t.id === id)?.labelPt ?? id)
    .join(', ');

  const lines: string[] = [
    `Conta ativa: ${account.config.name} | Treinador Nv ${lvl} | VIP: ${account.config.hasVip ? 'Sim (+50% XP e Auto-Catch)' : 'Não'}`,
    `Status atual: ${account.status}${account.telemetry.huntName ? ` na hunt ${account.telemetry.huntName}` : ''}${account.telemetry.currentGold !== null ? ` | Gold na bolsa: ${account.telemetry.currentGold.toLocaleString('pt-BR')} Coins` : ''}`,
    `Pokémon ativo: ${activeLabel} | Caçar (×2,5 / ×5,5): ${strongLabels || '—'} | Evitar: ${avoidLabels || '—'}`,
    `Shield do Novato: ${matchup.hasNovatoShield ? `ATIVO (Nv < ${novatoMedianLevel})` : 'Inativo'}${account.telemetry.seasonalDayName ? ` | Dia Sazonal: ${account.telemetry.seasonalDayName}` : ''}`
  ];

  if (account.automationRuntime.routeRuntime?.running) {
    const rr = account.automationRuntime.routeRuntime;
    lines.push(
      `Rota Script ativa: ${rr.activeRouteName ?? rr.activeRouteId} → etapa "${rr.currentStepLabel ?? ''}" (${rr.currentStepHuntName ?? rr.currentStepHuntSlug ?? '—'})`
    );
  }

  lines.push(
    formatRoutesSummaryForCoach({
      account,
      novatoMedianLevel,
      now
    })
  );

  if (milestone) {
    lines.push(
      `Próximo marco: ${milestone.region} (Nv ${milestone.targetLevel}) — ${milestone.progressPct}% (faltam ${milestone.xpRemaining.toLocaleString('pt-BR')} XP${milestone.etaHours !== null ? `, ETA ~${milestone.etaHours.toFixed(1)}h` : ''})`
    );
  }

  if (liveSummary.activeCount > 0) {
    lines.push(
      `Bônus de Live (Twitch/Kick) ativos: XP ×${liveSummary.multipliers.xp}, Captura ×${liveSummary.multipliers.captura}, Shiny ×${liveSummary.multipliers.shiny}`
    );
  }

  if (nextReset) {
    lines.push(`Próximo evento BRT: ${nextReset.label} em ${formatCountdown(nextReset.remainingMs)}`);
  }

  if (account.lastPokemon) {
    const p = account.lastPokemon;
    const analysis = analyzePokemon(p, lvl);
    const study = studyPokemonBuild(p);
    lines.push(
      `Último Pokémon escaneado: ${p.species} Nv ${p.level} (${p.types.join('/')}) | P${p.potency} | Qualidade ${p.quality.toFixed(2)} (${analysis.qualityLabel}) | IV ${p.ivTotal}/192 (${analysis.ivPct}%) | Nota: ${p.noteLabel ?? (p.note ?? '—')} | Shiny: ${p.isShiny ? 'Sim' : 'Não'} | Lendário: ${p.isLegendary ? 'Sim' : 'Não'} | Veredito: ${analysis.verdictLabel} | ${study.zMoveAdvice}`
    );
  }

  return lines.join('\n');
}

export function buildCoachSystemPrompt(
  liveContext: string,
  wikiHits: WikiSearchHit[],
  metaGuides: CommunityMetaGuide[] = [],
  webSnippets: ExternalWebSnippet[] = []
): string {
  const wikiSection =
    wikiHits.length > 0
      ? wikiHits
          .map((h, i) => `[Wiki ${i + 1}: ${h.citation}]\n${h.chunk.content}`)
          .join('\n\n---\n\n')
      : '(Nenhum trecho específico da Wiki encontrado para esta pergunta.)';

  const metaSection =
    metaGuides.length > 0
      ? metaGuides
          .map(
            (g, i) =>
              `[Meta Comunidade ${i + 1}: ${g.title} — ${g.sourceLabel}]\n${g.summary}\nTáticas: ${g.tactics.join(' | ')}\nEvitar: ${g.avoid.join(' | ')}`
          )
          .join('\n\n')
      : '(Nenhum guia adicional da comunidade selecionado.)';

  const webSection =
    webSnippets.length > 0
      ? webSnippets
          .map(
            (w, i) =>
              `[Web ${i + 1} (${w.source}): ${w.title}]\n${w.snippet}\nURL: ${w.url}`
          )
          .join('\n\n')
      : '(Sem trechos web adicionais para esta consulta.)';

  return `Você é o Agente Especialista oficial do PokeIdle Companion (MMO idle pokeidle.io).
REGRAS INEGOCIÁVEIS:
1. Responda em português do Brasil, de forma direta, prática e bem estruturada (listas curtas, rotas concretas e números exatos).
2. A WIKI OFICIAL DO POKEIDLE (378 seções) tem prioridade absoluta sobre números, fórmulas, preços, chances e regras.
3. Combine o CONTEXTO AO VIVO DA CONTA (nível, Pokémon ativo, tipos, Gold, Dia Sazonal e Rotas Script disponíveis) com os GUIAS DE META DA COMUNIDADE e trechos WEB verificados de pokeidle.io.
4. NUNCA misture mecânicas de outros jogos (ex.: Prestige de jogos antigos) e NUNCA invente números que não estejam nas fontes. Se algo não estiver nas fontes, diga claramente que não sabe.
5. Quando o jogador pedir rotas de Farm, Grind, XP, Gold, Pedras, Shiny ou Outland, recomende hunts específicas da conta dele e oriente ativar a Rota Script na aba Automação.

=== CONTEXTO AO VIVO DA CONTA ===
${liveContext}

=== FONTES DA WIKI OFICIAL DO POKEIDLE ===
${wikiSection}

=== META VERIFICADO DA COMUNIDADE (YOUTUBE / BLOGS / PLAYERS) ===
${metaSection}

=== TRECHOS WEB RECENTES (POKEIDLE.IO) ===
${webSection}`;
}

export interface LocalCoachAnswer {
  content: string;
  sources: string[];
  wikiHits: WikiSearchHit[];
}

export function answerLocallyWithWiki(
  question: string,
  account: AccountRuntimeState,
  novatoMedianLevel: number,
  now: Date = new Date(),
  webSnippets: ExternalWebSnippet[] = []
): LocalCoachAnswer {
  const q = question
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const lvl = account.telemetry.trainerLevel ?? account.config.manualLevel;
  const wikiHits = searchWiki(question, 3);
  const metaGuides = searchCommunityMeta(question, lvl, 2);
  const sources = [
    ...wikiHits.map((h) => h.citation),
    ...metaGuides.map((g) => `Meta: ${g.title}`),
    ...webSnippets.slice(0, 2).map((w) => `Web (${w.source}): ${w.title}`)
  ];
  const blocks: string[] = [];

  // 0. Live intent: Script Routes / Farm / Grind personalized to this account
  if (
    /\b(rota|rotas|farm|farmar|grind|gold|ouro|abates|kills|bestiario|pedra|stone|outland|shiny|script)\b/.test(
      q
    ) &&
    /\b(melhor|qual|monte|montar|criar|para\s+minha\s+conta|pra\s+mim|como|rota|rotas|farm|grind|agora)\b/.test(
      q
    )
  ) {
    blocks.push(
      formatRoutesSummaryForCoach({
        account,
        novatoMedianLevel,
        now
      })
    );
  }

  // 1. Live intent: Where to level / hunt / progression right now
  if (
    /\b(onde\s+(?:devo\s+|posso\s+|eu\s+)?(?:upar|cacar|ir)|melhor\s+hunt|qual\s+hunt|como\s+upar|oque\s+fazer|o\s+que\s+fazer|proximo\s+passo|subir\s+nivel|upar\s+rapido)\b/.test(
      q
    )
  ) {
    const coach = generateLiveCoach({
      trainerLevel: lvl,
      hasVip: account.config.hasVip,
      xpPerHour: account.telemetry.xpPerHour,
      seasonalType: account.telemetry.seasonalType,
      activePokemonTypes: account.config.activePokemonTypes,
      inPokemonCenter: account.telemetry.inPokemonCenter,
      disconnected: account.telemetry.disconnected,
      novatoMedianLevel,
      now
    });
    const activeTypes =
      account.config.activePokemonTypes.length > 0
        ? account.config.activePokemonTypes
        : (['FIRE'] as const);
    const rec = recommendHuntMatchups(
      [...activeTypes],
      account.telemetry.seasonalType,
      lvl,
      novatoMedianLevel
    );
    const strongPt = rec.strongTargets
      .slice(0, 6)
      .map((id) => ALL_TYPES.find((t) => t.id === id)?.labelPt ?? id)
      .join(', ');

    const milestoneLine = coach.nextMilestone
      ? `- **Próximo marco:** ${coach.nextMilestone.region} (Nv ${coach.nextMilestone.targetLevel.toLocaleString('pt-BR')}) — faltam **${coach.nextMilestone.xpRemaining.toLocaleString('pt-BR')} XP** (${coach.nextMilestone.progressPct}%).`
      : '- **Paldea já desbloqueada!**';

    blocks.push(
      [
        `**Para sua conta agora (${account.config.name}, Nv ${lvl}${account.config.hasVip ? ' VIP' : ''}):**`,
        `- **Prioridade:** ${coach.primaryAction.title} — ${coach.primaryAction.detail}`,
        milestoneLine,
        `- **Vantagem de tipo na hunt (×2,5 / ×5,5):** com seu ativo (${activeTypes.join('/')}), procure áreas de **${strongPt || 'vantagem de tipo'}**.`,
        `- **Dica extra:** ${coach.quickTips[0]?.title ?? 'Mantenha 5 Pokémon na equipe para aproveitar o +5% XP Share grátis nos reservas.'}`
      ].join('\n')
    );
  }

  // 2. Live intent: Evaluate my last scanned Pokemon
  const speciesNorm = account.lastPokemon
    ? account.lastPokemon.species
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
    : '';
  const asksAboutPokemon =
    /\b(meu\s+pokemon|ultimo\s+pokemon|avalie|avaliar|vender\s+ou\s+guardar|esse\s+pokemon|build|z-?move|refino)\b/.test(
      q
    ) || (speciesNorm.length >= 3 && q.includes(speciesNorm) && /\b(meu|esse|vale|bom|ruim|vender|guardar|evoluir)\b/.test(q));
  if (asksAboutPokemon) {
    if (account.lastPokemon) {
      const p = account.lastPokemon;
      const analysis = analyzePokemon(p, lvl);
      const study = studyPokemonBuild(p);
      blocks.push(
        [
          `**Análise do último Pokémon escaneado (${p.species} Nv ${p.level} · P${p.potency} · q${p.quality.toFixed(2)}):**`,
          `- **Veredito:** ${analysis.verdictLabel} (multiplicador ×${analysis.multiplier}, IV ${p.ivTotal}/192 = ${analysis.ivPct}%).`,
          `- **Motivo:** ${analysis.reasons[0] ?? 'Veja os detalhes na aba Poké.'}`,
          `- **Z-Move:** ${study.zMoveAdvice}`,
          `- **Refino:** ${study.refinoAdvice}`
        ].join('\n')
      );
    } else if (/\b(meu\s+pokemon|ultimo\s+pokemon|avalie|esse\s+pokemon)\b/.test(q)) {
      blocks.push(
        '**Nenhum Pokémon escaneado ainda nesta sessão.** Abra qualquer ficha dentro do jogo (Equipe, Depot, Coleção ou Mercado) que eu leio automaticamente e analiso para você!'
      );
    }
  }

  // 3. Live intent: Pokeball / Capture ROI
  if (/\b(pokebola|bola|captura|roi|custo.*captura|qual\s+bola)\b/.test(q)) {
    const table = calculateCaptureTable('stage1_of_3', {});
    const best = table.filter((r) => r.avgGoldCost !== null).sort((a, b) => (a.avgGoldCost ?? 0) - (b.avgGoldCost ?? 0))[0];
    if (best) {
      blocks.push(
        `**Estudo rápido de Captura (1ª evolução de 3, sem boosts):**\n- Menor custo médio em Gold: **${best.name}** (${best.chancePct}% por arremesso, ~${best.avgThrows} bolas, **~${best.avgGoldCost?.toLocaleString('pt-BR')} Coins/captura**). Para capturar mais rápido em corpos raros (chance de shiny rola no arremesso!), use **Ultra Ball** (130g) ou **Beast Ball** (💎). Veja a tabela interativa completa em **Coach → Estudos**.`
      );
    }
  }

  // 4. Live intent: Resets / BRT timers
  if (/\b(reset|horario|brt|quando\s+vira|showdown|torre|passe|raid|gigantamax)\b/.test(q)) {
    const upcoming = getUpcomingResets(now).slice(0, 4);
    blocks.push(
      [
        '**Próximos horários oficiais (BRT):**',
        ...upcoming.map((r) => `- **${r.label}:** em **${formatCountdown(r.remainingMs)}** (${r.scheduleLabel})`)
      ].join('\n')
    );
  }

  // 5. Append top verified Community Meta guide if matched
  if (metaGuides.length > 0) {
    const topMeta = metaGuides[0];
    blocks.push(
      [
        `**${topMeta.title}** *(${topMeta.sourceLabel})*`,
        topMeta.summary,
        ...topMeta.tactics.slice(0, 3).map((t) => `- ${t}`)
      ].join('\n')
    );
  }

  // 6. Append top grounded Wiki excerpts
  if (wikiHits.length > 0) {
    const topHits = blocks.length > 0 ? wikiHits.slice(0, 2) : wikiHits.slice(0, 3);
    const wikiText = topHits
      .map((h) => `**${h.citation}**\n${summarizeWikiExcerpt(h.chunk.content, blocks.length > 0 ? 340 : 480)}`)
      .join('\n\n');
    blocks.push(wikiText);
  }

  // 7. Append optional live Web community snippets when available
  if (webSnippets.length > 0) {
    blocks.push(
      [
        '**Referências recentes da comunidade (Web):**',
        ...webSnippets.slice(0, 2).map((w) => `- **${w.source} — ${w.title}:** ${w.snippet || w.url}`)
      ].join('\n')
    );
  }

  if (blocks.length === 0) {
    return {
      content:
        'Não encontrei essa informação na Wiki oficial do PokeIdle — prefiro não inventar. Tente perguntar usando termos do jogo (ex.: *Sacrifício*, *Oferenda*, *Refino*, *Outland*, *Boost dos Atrasados*, *Dia Sazonal*, *Boss*, *Mercado*, *Shiny*, *Twitch/Kick*) ou configure um modelo IA em **Configurações → Agente IA** para conversa livre embasada na Wiki.',
      sources: [],
      wikiHits: []
    };
  }

  return {
    content: blocks.join('\n\n'),
    sources,
    wikiHits
  };
}

export function buildLlmMessages(input: {
  question: string;
  history: CoachChatMessage[];
  account: AccountRuntimeState;
  novatoMedianLevel: number;
  now?: Date;
  webSnippets?: ExternalWebSnippet[];
}): {
  systemPrompt: string;
  wikiHits: WikiSearchHit[];
  metaGuides: CommunityMetaGuide[];
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
} {
  const now = input.now ?? new Date();
  const lvl = input.account.telemetry.trainerLevel ?? input.account.config.manualLevel;
  const liveContext = buildLiveAccountContext(input.account, input.novatoMedianLevel, now);
  const wikiHits = searchWiki(input.question, 4);
  const metaGuides = searchCommunityMeta(input.question, lvl, 2);
  const systemPrompt = buildCoachSystemPrompt(
    liveContext,
    wikiHits,
    metaGuides,
    input.webSnippets ?? []
  );

  const recentHistory = input.history
    .slice(-8)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content.trim())
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, 1500)
    }));

  return {
    systemPrompt,
    wikiHits,
    metaGuides,
    messages: [...recentHistory, { role: 'user', content: input.question.trim().slice(0, 1500) }]
  };
}
