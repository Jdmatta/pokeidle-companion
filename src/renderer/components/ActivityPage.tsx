import {
  Activity,
  Bot,
  Check,
  Copy,
  FileText,
  FolderOpen,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccountRuntimeState, ParsedPokemonSheet } from '../../core/types';
import { analyzePokemon } from '../../core/wiki/pokemon';

interface ActivityPageProps {
  accounts: AccountRuntimeState[];
  onLoadLogs: () => Promise<{ path: string; content: string }>;
  onOpenLogsFolder: () => void;
  onCopyText: (text: string) => void;
  onOpenPokemonInAccount: (accountId: string, sheet: ParsedPokemonSheet) => void;
}

type FeedItem =
  | {
      kind: 'auto';
      id: string;
      timestamp: number;
      accountId: string;
      accountName: string;
      level: 'info' | 'action' | 'warn' | 'error';
      message: string;
    }
  | {
      kind: 'pokemon';
      id: string;
      timestamp: number;
      accountId: string;
      accountName: string;
      trainerLevel: number;
      sheet: ParsedPokemonSheet;
    };

export function ActivityPage({
  accounts,
  onLoadLogs,
  onOpenLogsFolder,
  onCopyText,
  onOpenPokemonInAccount
}: ActivityPageProps) {
  const [filterKind, setFilterKind] = useState<'all' | 'auto' | 'pokemon'>('all');
  const [filterAccount, setFilterAccount] = useState<string>('all');
  const [appLogs, setAppLogs] = useState<{ path: string; content: string } | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [copied, setCopied] = useState(false);

  const refreshLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const data = await onLoadLogs();
      setAppLogs(data);
    } finally {
      setLoadingLogs(false);
    }
  }, [onLoadLogs]);

  useEffect(() => {
    void refreshLogs();
  }, [refreshLogs]);

  const feed = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = [];
    for (const acc of accounts) {
      if (filterAccount !== 'all' && acc.config.id !== filterAccount) continue;
      const lvl = acc.telemetry.trainerLevel ?? acc.config.manualLevel;

      if (filterKind === 'all' || filterKind === 'auto') {
        for (const log of acc.automationRuntime.logs) {
          items.push({
            kind: 'auto',
            id: `auto-${acc.config.id}-${log.id}`,
            timestamp: log.timestamp,
            accountId: acc.config.id,
            accountName: acc.config.name,
            level: log.level,
            message: log.message
          });
        }
      }

      if (filterKind === 'all' || filterKind === 'pokemon') {
        for (const sheet of acc.pokemonHistory) {
          items.push({
            kind: 'pokemon',
            id: `poke-${acc.config.id}-${sheet.species}-${sheet.detectedAt}`,
            timestamp: sheet.detectedAt,
            accountId: acc.config.id,
            accountName: acc.config.name,
            trainerLevel: lvl,
            sheet
          });
        }
      }
    }
    return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 80);
  }, [accounts, filterKind, filterAccount]);

  const totalRecoveries = accounts.reduce((s, a) => s + a.automationRuntime.recoveriesCount, 0);
  const totalGoldSpent = accounts.reduce((s, a) => s + a.automationRuntime.goldSpentSession, 0);
  const totalScanned = accounts.reduce((s, a) => s + a.pokemonHistory.length, 0);

  return (
    <div className="h-full overflow-y-auto bg-canvas px-6 py-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header & Session Counters */}
        <section className="pb-4 border-b border-rule flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--color-accent-soft)',
                color: 'var(--color-accent-ink)'
              }}
            >
              <Activity className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-[15px] font-semibold text-ink leading-tight">
                Atividade &amp; Logs
              </h1>
              <p className="text-[11.5px] text-muted mt-0.5">
                Eventos de automação, Pokémon analisados e log técnico persistente (app.log).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[11.5px] font-mono-num">
            <div className="text-right">
              <div className="text-[10px] text-subtle font-sans">Ciclos auto</div>
              <div className="text-ink font-semibold">{totalRecoveries}</div>
            </div>
            <div className="h-6 w-px bg-[var(--color-rule)]" aria-hidden="true" />
            <div className="text-right">
              <div className="text-[10px] text-subtle font-sans">Gold gasto NPC</div>
              <div className="text-ink font-semibold">
                {totalGoldSpent.toLocaleString('pt-BR')}g
              </div>
            </div>
            <div className="h-6 w-px bg-[var(--color-rule)]" aria-hidden="true" />
            <div className="text-right">
              <div className="text-[10px] text-subtle font-sans">Fichas lidas</div>
              <div className="text-ink font-semibold">{totalScanned}</div>
            </div>
          </div>
        </section>

        {/* 2-Column Split */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6 items-start">
          {/* Left: Unified Account Timeline */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-wash border border-soft text-[11px]">
                {(
                  [
                    ['all', 'Tudo'],
                    ['auto', 'Automação'],
                    ['pokemon', 'Pokémon lidos']
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilterKind(id)}
                    className={`h-6 px-2.5 rounded-md font-medium cursor-pointer transition-colors ${
                      filterKind === id ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {accounts.length > 1 && (
                <select
                  aria-label="Filtrar por conta"
                  value={filterAccount}
                  onChange={(e) => setFilterAccount(e.target.value)}
                  className="h-7 rounded-lg bg-wash border border-soft px-2 text-[11px] text-ink cursor-pointer"
                >
                  <option value="all">Todas as contas</option>
                  {accounts.map((a) => (
                    <option key={a.config.id} value={a.config.id}>
                      {a.config.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {feed.length === 0 ? (
              <div className="mat-card p-8 text-center space-y-1.5">
                <Activity className="w-5 h-5 text-subtle mx-auto" aria-hidden="true" />
                <div className="text-[12.5px] font-medium text-ink">Sem eventos nesta sessão</div>
                <p className="text-[11px] text-muted">
                  Abra uma ficha de Pokémon no jogo ou ative a automação para acompanhar tudo aqui.
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-surface border border-rule divide-y divide-[var(--color-rule)] max-h-[calc(100vh-220px)] overflow-y-auto">
                {feed.map((item) => {
                  const timeStr = new Date(item.timestamp).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                  });

                  if (item.kind === 'auto') {
                    const dotColor =
                      item.level === 'error'
                        ? 'bg-red-500'
                        : item.level === 'warn'
                          ? 'bg-amber-500'
                          : item.level === 'action'
                            ? 'bg-emerald-500'
                            : 'bg-[var(--color-faint)]';

                    return (
                      <div
                        key={item.id}
                        className="px-3.5 py-2.5 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Bot className="w-3.5 h-3.5 text-subtle mt-0.5 shrink-0" aria-hidden="true" />
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 text-[10.5px] text-subtle">
                              <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
                              <span className="font-medium text-muted">{item.accountName}</span>
                              <span>· Automação</span>
                            </div>
                            <div
                              className="text-[12px] leading-snug"
                              style={{
                                color:
                                  item.level === 'error'
                                    ? 'var(--color-poke)'
                                    : item.level === 'action'
                                      ? 'var(--color-ink)'
                                      : 'var(--color-muted)'
                              }}
                            >
                              {item.message}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-num text-[10.5px] text-subtle shrink-0">
                          {timeStr}
                        </span>
                      </div>
                    );
                  }

                  const analysis = analyzePokemon(item.sheet, item.trainerLevel);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenPokemonInAccount(item.accountId, item.sheet)}
                      className="w-full px-3.5 py-2.5 flex items-start justify-between gap-3 text-left hover:bg-wash/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Sparkles
                          className="w-3.5 h-3.5 mt-0.5 shrink-0"
                          style={{ color: 'var(--color-accent-ink)' }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-[10.5px] text-subtle">
                            <span className="font-medium text-muted">{item.accountName}</span>
                            <span>· Ficha lida</span>
                          </div>
                          <div className="text-[12px] font-medium text-ink flex flex-wrap items-center gap-1.5">
                            <span>
                              {item.sheet.isShiny ? '✨ ' : ''}
                              {item.sheet.species}
                            </span>
                            <span className="font-mono-num text-[11px] text-muted">
                              P{item.sheet.potency} · q{item.sheet.quality.toFixed(2)} · IV{' '}
                              {item.sheet.ivTotal}
                            </span>
                            <span
                              className="px-1.5 py-0.2 rounded text-[10px] font-medium"
                              style={{
                                backgroundColor: 'var(--color-accent-soft)',
                                color: 'var(--color-accent-ink)'
                              }}
                            >
                              {analysis.verdictLabel}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num text-[10.5px] text-subtle shrink-0">
                        {timeStr}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right: Persistent app.log Viewer */}
          <section className="mat-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-subtle" aria-hidden="true" />
                <div>
                  <h2 className="text-[12.5px] font-semibold text-ink">
                    Log técnico (app.log)
                  </h2>
                  {appLogs?.path && (
                    <div className="text-[10px] font-mono-num text-subtle truncate max-w-[260px]">
                      {appLogs.path}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void refreshLogs()}
                  disabled={loadingLogs}
                  className="h-7 px-2.5 rounded-lg bg-surface hover-chip border border-soft text-[11px] text-ink inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${loadingLogs ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Atualizar</span>
                </button>
                {appLogs && (
                  <button
                    type="button"
                    onClick={() => {
                      onCopyText(appLogs.content);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="h-7 px-2.5 rounded-lg bg-surface hover-chip border border-soft text-[11px] text-ink inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? (
                      <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3 h-3 text-muted" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenLogsFolder}
                  title="Abrir pasta de logs no Explorer"
                  className="h-7 px-2 rounded-lg bg-surface hover-chip border border-soft text-muted hover:text-ink inline-flex items-center justify-center cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <pre className="p-3 rounded-xl bg-surface border border-rule text-[10.5px] font-mono-num text-muted leading-relaxed h-[calc(100vh-290px)] min-h-[280px] overflow-auto whitespace-pre-wrap">
              {appLogs?.content || (loadingLogs ? 'Carregando app.log...' : 'Sem registros ainda.')}
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
