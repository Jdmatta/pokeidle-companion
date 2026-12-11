import { describe, expect, it } from 'vitest';
import { createInitialAutomationRuntime } from '../src/core/automation/recovery-machine';
import { createDefaultAutomationConfig } from '../src/core/automation/restock-planner';
import {
  answerLocallyWithWiki,
  buildLlmMessages,
  isAllowedOllamaUrl
} from '../src/core/coach/agent-engine';
import { AccountRuntimeState } from '../src/core/types';
import { getWikiChunkCount, searchWiki } from '../src/core/wiki/wiki-search';

function makeAccount(): AccountRuntimeState {
  return {
    config: {
      id: 'acc-1',
      name: 'Conta Main',
      manualLevel: 12,
      hasVip: true,
      activePokemonTypes: ['FIRE'],
      automation: createDefaultAutomationConfig()
    },
    telemetry: {
      trainerLevel: 12,
      currentGold: 35000,
      inventory: { small_potion: 20, revive: 5 },
      liveBonuses: { twitch: null, kick: null },
      huntName: 'Caterpie',
      huntSlug: 'caterpie',
      huntLevel: 5,
      xpPerHour: 25000,
      goldPerHour: 10000,
      killsPerHour: 200,
      seasonalDayName: null,
      seasonalType: null,
      inPokemonCenter: false,
      disconnected: false,
      shiniesSeenSession: null,
      shiniesCaughtSession: null,
      updatedAt: Date.now()
    },
    automationRuntime: createInitialAutomationRuntime(),
    lastPokemon: {
      species: 'Charmander',
      level: 12,
      types: ['FIRE'],
      potency: 4,
      quality: 1.55,
      ivTotal: 158,
      baseStats: { hp: 39, atk: 52, def: 43, spAtk: 60, spDef: 50, speed: 65 },
      note: 5.2,
      isShiny: false,
      isLegendary: false,
      source: 'dom',
      detectedAt: Date.now()
    },
    pokemonHistory: [],
    status: 'hunting',
    isLoaded: true,
    memoryMb: null
  };
}

describe('Official Wiki BM25 RAG & Coach Agent', () => {
  it('loads all official Wiki chunks and retrieves exact chapters for game questions', () => {
    expect(getWikiChunkCount()).toBeGreaterThan(300);

    const sacHits = searchWiki('como funciona o sacrificio e quantos pontos vale');
    expect(sacHits.length).toBeGreaterThan(0);
    expect(sacHits[0].citation.toLowerCase()).toContain('sacrif');

    const refinoHits = searchWiki('quantas pedras custa o refino e se spd refina');
    expect(refinoHits.length).toBeGreaterThan(0);
    expect(refinoHits.some((h) => h.chunk.content.toLowerCase().includes('500'))).toBe(true);
  });

  it('answers live progression and Pokemon analysis questions with real account context', () => {
    const acc = makeAccount();
    const prog = answerLocallyWithWiki('onde devo upar agora?', acc, 1605);
    expect(prog.content).toContain('Nv 12');
    expect(prog.content).toContain('Outland');

    const pk = answerLocallyWithWiki('avalie meu ultimo pokemon', acc, 1605);
    expect(pk.content).toContain('Charmander');
    expect(pk.content).toContain('P4');
    expect(pk.content).toContain('Z-Move');
  });

  it('refuses to invent facts when nothing matches the official Wiki', () => {
    const acc = makeAccount();
    const res = answerLocallyWithWiki('zxqvblargfoobar999', acc, 1605);
    expect(res.sources).toHaveLength(0);
    expect(res.content).toMatch(/não encontrei|não inventar/i);
  });

  it('builds grounded LLM system prompts with account context + Wiki sources and restricts Ollama to localhost', () => {
    const acc = makeAccount();
    const built = buildLlmMessages({
      question: 'Como funciona o Boost dos Atrasados?',
      history: [],
      account: acc,
      novatoMedianLevel: 1605
    });
    expect(built.systemPrompt).toContain('NUNCA invente');
    expect(built.systemPrompt).toContain('Conta Main');
    expect(built.wikiHits.length).toBeGreaterThan(0);

    expect(isAllowedOllamaUrl('http://localhost:11434')).toBe(true);
    expect(isAllowedOllamaUrl('http://127.0.0.1:11434')).toBe(true);
    expect(isAllowedOllamaUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isAllowedOllamaUrl('https://evil.example.com')).toBe(false);
  });
});
