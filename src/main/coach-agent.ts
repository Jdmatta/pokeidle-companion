import { AccountRuntimeState, CoachAiConfig, CoachChatMessage } from '../core/types';
import {
  answerLocallyWithWiki,
  buildLlmMessages,
  DEFAULT_AI_MODELS,
  DEFAULT_OLLAMA_URL,
  ExternalWebSnippet,
  isAllowedOllamaUrl
} from '../core/coach/agent-engine';
import { searchPokeIdleCommunityWeb } from './web-research';

export interface AskCoachInput {
  question: string;
  history: CoachChatMessage[];
  account: AccountRuntimeState;
  novatoMedianLevel: number;
  aiConfig: CoachAiConfig;
  apiKey: string | null;
}

export interface AskCoachReply {
  content: string;
  sources: string[];
  engineLabel: string;
}

const REQUEST_TIMEOUT_MS = 25_000;

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit
): Promise<{ ok: boolean; status: number; data: unknown; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let data: unknown = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data, text };
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(
  apiKey: string,
  model: string,
  systemPrompt: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
): Promise<string> {
  const safeModel = model.trim() || DEFAULT_AI_MODELS.gemini;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent`;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));

  const res = await fetchJsonWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 900
      }
    })
  });

  if (!res.ok) {
    const errObj = res.data as { error?: { message?: string } } | null;
    throw new Error(errObj?.error?.message || `Gemini HTTP ${res.status}`);
  }

  const parsed = res.data as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const reply = parsed?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('')
    .trim();
  if (!reply) throw new Error('Gemini retornou resposta vazia.');
  return reply;
}

async function callOpenAi(
  apiKey: string,
  model: string,
  systemPrompt: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
): Promise<string> {
  const safeModel = model.trim() || DEFAULT_AI_MODELS.openai;
  const res = await fetchJsonWithTimeout('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: safeModel,
      temperature: 0.3,
      max_tokens: 900,
      messages: [{ role: 'system', content: systemPrompt }, ...messages]
    })
  });

  if (!res.ok) {
    const errObj = res.data as { error?: { message?: string } } | null;
    throw new Error(errObj?.error?.message || `OpenAI HTTP ${res.status}`);
  }

  const parsed = res.data as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const reply = parsed?.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('OpenAI retornou resposta vazia.');
  return reply;
}

async function callOllama(
  ollamaUrl: string,
  model: string,
  systemPrompt: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
): Promise<string> {
  const baseUrl = (ollamaUrl || DEFAULT_OLLAMA_URL).trim().replace(/\/+$/, '');
  if (!isAllowedOllamaUrl(baseUrl)) {
    throw new Error('URL do Ollama bloqueada por segurança (use apenas http://localhost:11434).');
  }
  const safeModel = model.trim() || DEFAULT_AI_MODELS.ollama;

  const res = await fetchJsonWithTimeout(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: safeModel,
      stream: false,
      options: { temperature: 0.3 },
      messages: [{ role: 'system', content: systemPrompt }, ...messages]
    })
  });

  if (!res.ok) {
    throw new Error(`Ollama HTTP ${res.status} (verifique se o Ollama está rodando)`);
  }

  const parsed = res.data as { message?: { content?: string } };
  const reply = parsed?.message?.content?.trim();
  if (!reply) throw new Error('Ollama retornou resposta vazia.');
  return reply;
}

export async function askCoachAgent(input: AskCoachInput): Promise<AskCoachReply> {
  const question = input.question.trim();
  if (!question) {
    return {
      content: 'Digite sua dúvida sobre o PokeIdle (hunts, Pokémon, taxas, eventos, builds...).',
      sources: [],
      engineLabel: 'Wiki Local'
    };
  }

  const { provider, model, ollamaUrl, webResearchEnabled } = input.aiConfig;

  let webSnippets: ExternalWebSnippet[] = [];
  if (webResearchEnabled !== false) {
    try {
      webSnippets = await searchPokeIdleCommunityWeb(question);
    } catch {
      webSnippets = [];
    }
  }

  if (provider === 'local') {
    const local = answerLocallyWithWiki(
      question,
      input.account,
      input.novatoMedianLevel,
      new Date(),
      webSnippets
    );
    return {
      content: local.content,
      sources: local.sources,
      engineLabel: webSnippets.length > 0 ? 'Especialista · Wiki + Meta + Web' : 'Especialista · Wiki + Meta'
    };
  }

  const { systemPrompt, wikiHits, metaGuides, messages } = buildLlmMessages({
    question,
    history: input.history,
    account: input.account,
    novatoMedianLevel: input.novatoMedianLevel,
    webSnippets
  });
  const sources = [
    ...wikiHits.map((h) => h.citation),
    ...metaGuides.map((g) => `Meta: ${g.title}`),
    ...webSnippets.slice(0, 2).map((w) => `Web (${w.source}): ${w.title}`)
  ];

  try {
    if (provider === 'gemini') {
      if (!input.apiKey) {
        throw new Error('API Key do Gemini não configurada (abra Configurações → Agente IA).');
      }
      const text = await callGemini(input.apiKey, model, systemPrompt, messages);
      return { content: text, sources, engineLabel: `Gemini (${model || DEFAULT_AI_MODELS.gemini})` };
    }

    if (provider === 'openai') {
      if (!input.apiKey) {
        throw new Error('API Key da OpenAI não configurada (abra Configurações → Agente IA).');
      }
      const text = await callOpenAi(input.apiKey, model, systemPrompt, messages);
      return { content: text, sources, engineLabel: `OpenAI (${model || DEFAULT_AI_MODELS.openai})` };
    }

    if (provider === 'ollama') {
      const text = await callOllama(ollamaUrl, model, systemPrompt, messages);
      return { content: text, sources, engineLabel: `Ollama (${model || DEFAULT_AI_MODELS.ollama})` };
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'erro desconhecido';
    const fallback = answerLocallyWithWiki(question, input.account, input.novatoMedianLevel);
    return {
      content: `*Fallback para Wiki Local (${reason})*\n\n${fallback.content}`,
      sources: fallback.sources,
      engineLabel: 'Wiki Local (fallback)'
    };
  }

  const local = answerLocallyWithWiki(question, input.account, input.novatoMedianLevel);
  return {
    content: local.content,
    sources: local.sources,
    engineLabel: 'Wiki Local'
  };
}
