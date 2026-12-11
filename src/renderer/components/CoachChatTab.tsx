import {
  BookOpen,
  Loader2,
  SendHorizontal,
  Settings,
  Sparkles,
  Trash2
} from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import {
  AccountRuntimeState,
  CoachAiConfig,
  CoachChatMessage
} from '../../core/types';
import { PokeOrb } from './PokeOrb';

interface CoachChatTabProps {
  account: AccountRuntimeState;
  aiConfig: CoachAiConfig;
  messages: CoachChatMessage[];
  onMessagesChange: (next: CoachChatMessage[]) => void;
  onAskCoach: (
    question: string,
    history: CoachChatMessage[]
  ) => Promise<{ content: string; sources: string[]; engineLabel: string }>;
  onOpenSettings: () => void;
  fullHeight?: boolean;
}

/**
 * Pure React JSX markdown renderer (bold, italic, inline code, bullets).
 * Zero dangerouslySetInnerHTML — 100% XSS safe.
 */
function renderInlineTokens(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono-num text-[10.5px] px-1 py-0.5 rounded bg-wash border border-soft text-ink"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-muted">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function SafeMessageBody({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/);
  return (
    <div className="space-y-2 text-[11.5px] leading-relaxed">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').filter((l) => l.trim().length > 0);
        const isList = lines.length > 0 && lines.every((l) => /^[-•*]\s+/.test(l.trim()));
        if (isList) {
          return (
            <ul key={bIdx} className="space-y-1">
              {lines.map((line, lIdx) => (
                <li key={lIdx} className="flex items-start gap-1.5">
                  <span
                    className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: 'var(--color-poke)' }}
                    aria-hidden="true"
                  />
                  <span>{renderInlineTokens(line.trim().replace(/^[-•*]\s+/, ''))}</span>
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={bIdx} className="whitespace-pre-line">
            {lines.map((line, lIdx) => (
              <Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderInlineTokens(line)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

const PROVIDER_LABELS: Record<CoachAiConfig['provider'], string> = {
  local: 'Especialista · Wiki + Meta',
  gemini: 'Especialista · Gemini IA',
  openai: 'Especialista · OpenAI IA',
  ollama: 'Especialista · Ollama'
};

export function CoachChatTab({
  account,
  aiConfig,
  messages,
  onMessagesChange,
  onAskCoach,
  onOpenSettings,
  fullHeight = false
}: CoachChatTabProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const quickPrompts = [
    'Monte uma rota de Farm e Grind para minha conta',
    'Qual a melhor forma de farmar Gold e XP no meu nível?',
    account.lastPokemon
      ? `Avalie meu ${account.lastPokemon.species}`
      : 'Outland vs Shiny: o que compensa mais?',
    'Como funciona o Bestiário e Ao2 do inicial?'
  ];

  const handleSend = async (rawQuestion?: string) => {
    const q = (rawQuestion ?? draft).trim();
    if (!q || sending) return;

    const userMsg: CoachChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
      timestamp: Date.now()
    };

    const nextHistory = [...messages, userMsg];
    onMessagesChange(nextHistory);
    if (!rawQuestion) setDraft('');
    setSending(true);

    try {
      const reply = await onAskCoach(q, messages);
      const botMsg: CoachChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: reply.content,
        sources: reply.sources,
        engineLabel: reply.engineLabel,
        timestamp: Date.now()
      };
      onMessagesChange([...nextHistory, botMsg]);
    } catch {
      onMessagesChange([
        ...nextHistory,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: 'Não consegui processar sua pergunta agora. Tente novamente.',
          engineLabel: 'Coach',
          timestamp: Date.now()
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className={`flex flex-col text-xs ${
        fullHeight ? 'h-full min-h-0' : 'h-[calc(100vh-186px)] min-h-[380px]'
      }`}
    >
      {/* Agent Engine Bar */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-rule shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <PokeOrb size="sm" tone={sending ? 'lilac' : 'live'} />
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-ink truncate">
              {PROVIDER_LABELS[aiConfig.provider]}
              {aiConfig.webResearchEnabled !== false ? ' + Web' : ''}
            </div>
            <div className="text-[10px] text-subtle truncate">
              Conta Nv {account.telemetry.trainerLevel ?? account.config.manualLevel} · 378 seções
              Wiki + Meta Comunidade
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            title="Configurar provedor IA (Wiki Local, Gemini, OpenAI ou Ollama)"
            className="h-7 px-2 rounded-full bg-wash hover-chip border border-soft text-[10px] text-muted hover:text-ink inline-flex items-center gap-1 cursor-pointer"
          >
            <Settings className="w-3 h-3" aria-hidden="true" />
            <span>IA</span>
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onMessagesChange([])}
              aria-label="Limpar conversa"
              title="Limpar conversa"
              className="w-7 h-7 rounded-full bg-wash hover-chip border border-soft flex items-center justify-center text-muted hover:text-ink cursor-pointer"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Viewport */}
      <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-0.5">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <div className="mat-card p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--color-lilac-ink)' }} aria-hidden="true" />
                <span>Pergunte qualquer coisa sobre o PokeIdle</span>
              </div>
              <p className="text-[11px] text-muted leading-relaxed">
                Combino os dados ao vivo da sua conta + todas as 378 seções da Wiki oficial + guias
                verificados da comunidade (YouTube, Reddit e blogs de pokeidle.io) para montar suas
                melhores rotas.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] text-subtle px-1">Perguntas rápidas</div>
              <div className="flex flex-wrap gap-1.5">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    className="px-3 py-1.5 rounded-full bg-wash hover-chip border border-soft text-[11px] text-ink text-left transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-tr-sm px-3 py-2 btn-cta text-[11.5px] leading-relaxed">
                  {msg.content}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="space-y-1.5">
                <div className="inner-sheet rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-ink space-y-2">
                  <SafeMessageBody content={msg.content} />

                  {(msg.sources?.length || msg.engineLabel) && (
                    <div className="pt-2 border-t border-rule flex flex-wrap items-center gap-1">
                      {msg.engineLabel && (
                        <span
                          className="text-[9.5px] px-1.5 py-0.5 rounded-full font-medium"
                          style={{
                            backgroundColor: 'var(--color-lilac)',
                            color: 'var(--color-lilac-ink)'
                          }}
                        >
                          {msg.engineLabel}
                        </span>
                      )}
                      {msg.sources?.slice(0, 3).map((src) => (
                        <span
                          key={src}
                          className="inline-flex items-center gap-1 text-[9.5px] px-1.5 py-0.5 rounded-full bg-wash text-muted max-w-full truncate"
                          title={src}
                        >
                          <BookOpen className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[175px]">{src}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          )
        )}

        {sending && (
          <div className="inner-sheet rounded-2xl px-3.5 py-2.5 inline-flex items-center gap-2 text-[11px] text-muted">
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            <span>Consultando Wiki e dados da conta...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="pt-2.5 border-t border-rule shrink-0">
        <div className="flex items-end gap-1.5 rounded-2xl bg-wash border border-soft px-2.5 py-1.5 focus-within:border-[var(--color-ink)]">
          <textarea
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Pergunte sobre hunts, Pokémon, taxas, eventos..."
            aria-label="Perguntar ao agente Coach"
            className="flex-1 bg-transparent text-xs text-ink placeholder:text-subtle resize-none max-h-24 py-1 focus:outline-none"
          />
          <button
            type="button"
            disabled={sending || !draft.trim()}
            onClick={() => void handleSend()}
            aria-label="Enviar pergunta"
            className="w-7 h-7 rounded-full btn-cta flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
          >
            <SendHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
