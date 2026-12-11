import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Crown,
  Home,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Zap
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AccountConfig,
  AccountRuntimeState,
  MAX_ACCOUNTS,
  SystemMetrics
} from '../../core/types';
import { formatCountdown, getUpcomingResets } from '../../core/wiki/timers';
import { getNextRegionMilestone } from '../../core/wiki/xp';

interface DashboardViewProps {
  accounts: AccountRuntimeState[];
  systemMetrics: SystemMetrics;
  onOpenAccount: (id: string) => void;
  onAddAccount: () => void;
  onRemoveAccount: (id: string) => void;
  onReloadAccount: (id: string) => void;
  onUpdateAccount: (id: string, patch: Partial<AccountConfig>) => void;
  onCopySummary: (text: string) => void;
}

function formatNumber(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '—';
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toLocaleString('pt-BR');
}

function formatMem(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1).replace('.', ',')} GB`;
  return `${mb} MB`;
}

export function DashboardView({
  accounts,
  systemMetrics,
  onOpenAccount,
  onAddAccount,
  onRemoveAccount,
  onReloadAccount,
  onUpdateAccount,
  onCopySummary
}: DashboardViewProps) {
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const resets = getUpcomingResets(now).sort((a, b) => a.remainingMs - b.remainingMs);
  const huntingCount = accounts.filter((a) => a.status === 'hunting').length;
  const wsReadyCount = accounts.filter((a) => a.automationRuntime.wsConnected).length;
  const alertAccounts = accounts.filter(
    (a) => a.status === 'disconnected' || a.status === 'center'
  );

  const handleCopyDiscord = () => {
    const lines = accounts.map((acc) => {
      const lvl = acc.telemetry.trainerLevel ?? acc.config.manualLevel;
      const hunt = acc.telemetry.huntName ? ` · ${acc.telemetry.huntName}` : '';
      const xp = acc.telemetry.xpPerHour ? ` · ${formatNumber(acc.telemetry.xpPerHour)} XP/h` : '';
      const vip = acc.config.hasVip ? ' [VIP]' : '';
      return `• **${acc.config.name}**${vip}: Nv ${lvl.toLocaleString('pt-BR')}${hunt}${xp}`;
    });
    onCopySummary(`**PokeIdle Companion — Resumo**\n${lines.join('\n')}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="h-full overflow-y-auto bg-canvas px-6 py-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <section className="pb-4 border-b border-rule flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--color-accent-soft)',
                color: 'var(--color-accent-ink)'
              }}
            >
              <Home className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-[15px] font-semibold text-ink leading-tight">
                Visão Geral das Contas
              </h1>
              <p className="text-[11.5px] text-muted mt-0.5">
                Sessões isoladas rodando em segundo plano sem throttling. Fechar no X minimiza para a
                bandeja.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyDiscord}
              className="h-8 flex items-center gap-1.5 px-3 rounded-lg bg-wash hover-chip border border-soft text-[11.5px] font-medium text-ink transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-muted" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{copied ? 'Copiado p/ Discord' : 'Copiar resumo'}</span>
            </button>

            {accounts.length < MAX_ACCOUNTS && (
              <button
                type="button"
                onClick={onAddAccount}
                className="h-8 flex items-center gap-1.5 px-3.5 rounded-lg btn-cta text-[11.5px] font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Nova conta</span>
              </button>
            )}
          </div>
        </section>

        {/* Alert banner if any account needs attention */}
        {alertAccounts.length > 0 && (
          <div
            role="status"
            style={{
              backgroundColor: 'var(--color-poke-soft)',
              color: 'var(--color-poke-ink)',
              borderColor: 'var(--color-poke)'
            }}
            className="rounded-xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-center gap-2">
              <AlertCircle
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--color-poke)' }}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                <strong>Atenção:</strong>{' '}
                {alertAccounts
                  .map(
                    (a) =>
                      `${a.config.name} (${a.status === 'disconnected' ? 'desconectada' : 'Centro Pokémon'})`
                  )
                  .join(' · ')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenAccount(alertAccounts[0].config.id)}
              className="h-7 px-3 rounded-lg bg-surface hover-chip border border-soft text-[11px] font-medium text-ink transition-colors cursor-pointer shrink-0"
            >
              Abrir conta
            </button>
          </div>
        )}

        {/* 2-Column Main Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-6 items-start">
          {/* Left Column: Account Cards */}
          <section className="space-y-3">
            <div className="flex items-center justify-between text-[11.5px] text-subtle">
              <span className="font-medium text-ink">
                Grupo de vínculo ({accounts.length}/{MAX_ACCOUNTS})
              </span>
              <span className="font-mono-num">
                {huntingCount} {huntingCount === 1 ? 'caçando' : 'caçando'} · Script WS (
                {wsReadyCount})
              </span>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {accounts.map((acc, idx) => {
                const lvl = acc.telemetry.trainerLevel ?? acc.config.manualLevel;
                const milestone = getNextRegionMilestone(lvl, acc.telemetry.xpPerHour);
                const num = String(idx + 1).padStart(2, '0');

                const statusMeta =
                  acc.status === 'hunting'
                    ? {
                        label: 'Caçando',
                        bg: 'var(--color-sage-soft)',
                        ink: 'var(--color-sage-ink)',
                        dot: 'bg-emerald-500'
                      }
                    : acc.status === 'center'
                      ? {
                          label: 'Centro',
                          bg: 'var(--color-sun-soft)',
                          ink: 'var(--color-sun-ink)',
                          dot: 'bg-amber-500'
                        }
                      : acc.status === 'disconnected'
                        ? {
                            label: 'Offline',
                            bg: 'var(--color-poke-soft)',
                            ink: 'var(--color-poke-ink)',
                            dot: 'bg-[#e3350d]'
                          }
                        : {
                            label: 'Pronta',
                            bg: 'var(--color-chip)',
                            ink: 'var(--color-muted)',
                            dot: 'bg-[var(--color-subtle)]'
                          };

                return (
                  <article
                    key={acc.config.id}
                    className="mat-card p-3.5 flex flex-col justify-between gap-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-num text-[10.5px] font-medium px-1.5 py-0.5 rounded-md bg-chip text-muted shrink-0">
                          {num}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <input
                              value={acc.config.name}
                              onChange={(e) =>
                                onUpdateAccount(acc.config.id, { name: e.target.value })
                              }
                              aria-label={`Nome da conta ${acc.config.name}`}
                              className="text-[13px] font-semibold text-ink bg-transparent border-b border-transparent hover:border-[var(--color-faint)] focus:border-[var(--color-accent)] focus:outline-none w-32 truncate transition-colors"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateAccount(acc.config.id, { hasVip: !acc.config.hasVip })
                              }
                              aria-pressed={acc.config.hasVip}
                              title="Alternar VIP (+50% XP e Auto-Catch)"
                              style={
                                acc.config.hasVip
                                  ? { backgroundColor: 'var(--color-sun)', color: '#161615' }
                                  : undefined
                              }
                              className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium cursor-pointer ${
                                acc.config.hasVip ? '' : 'bg-chip text-subtle hover:text-ink'
                              }`}
                            >
                              <Crown className="w-2.5 h-2.5" strokeWidth={2} aria-hidden="true" />
                              VIP
                            </button>
                            {acc.config.automation.autoRecoverEnabled && (
                              <span
                                title="Recuperação automática ao morrer ligada"
                                style={{
                                  backgroundColor: 'var(--color-sage-soft)',
                                  color: 'var(--color-sage-ink)'
                                }}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium"
                              >
                                <Zap className="w-2.5 h-2.5" aria-hidden="true" />
                                Auto
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-muted mt-0.5 truncate">
                            <span className="font-mono-num text-ink font-medium">
                              Nv {lvl.toLocaleString('pt-BR')}
                            </span>
                            {acc.telemetry.huntName ? ` · ${acc.telemetry.huntName}` : ''}
                            {acc.memoryMb ? ` · ${acc.memoryMb} MB` : ''}
                          </div>
                        </div>
                      </div>

                      <span
                        style={{ backgroundColor: statusMeta.bg, color: statusMeta.ink }}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10.5px] font-medium shrink-0"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`}
                          aria-hidden="true"
                        />
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="inner-sheet rounded-xl px-3 py-2.5 space-y-2 text-[11.5px]">
                      <div className="flex items-center justify-between">
                        <span className="text-subtle">XP / hora</span>
                        <span className="font-mono-num font-medium text-ink">
                          {formatNumber(acc.telemetry.xpPerHour)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1.5 border-t border-rule">
                        <span className="text-subtle">Gold / hora</span>
                        <span className="font-mono-num font-medium text-ink">
                          {formatNumber(acc.telemetry.goldPerHour)}
                        </span>
                      </div>

                      {milestone && (
                        <div className="space-y-1.5 pt-1.5 border-t border-rule">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-subtle truncate">
                              {milestone.region}{' '}
                              <span className="font-mono-num text-ink font-medium">
                                Nv {milestone.targetLevel.toLocaleString('pt-BR')}
                              </span>
                            </span>
                            <span className="font-mono-num text-muted">
                              {milestone.progressPct}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-chip overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.max(4, milestone.progressPct)}%`,
                                backgroundColor: 'var(--color-accent)'
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {acc.lastPokemon && (
                        <div className="pt-1.5 border-t border-rule flex items-center justify-between text-[10.5px]">
                          <span
                            style={{
                              backgroundColor: 'var(--color-accent-soft)',
                              color: 'var(--color-accent-ink)'
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium truncate"
                          >
                            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {acc.lastPokemon.species} · P{acc.lastPokemon.potency} · q
                              {acc.lastPokemon.quality.toFixed(2)}
                            </span>
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenAccount(acc.config.id)}
                          className="h-7 flex items-center gap-1 px-3 rounded-lg btn-cta text-[11.5px] font-medium cursor-pointer"
                        >
                          <span>Abrir conta</span>
                          <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onReloadAccount(acc.config.id)}
                          aria-label={`Recarregar ${acc.config.name}`}
                          title="Recarregar aba desta conta"
                          className="w-7 h-7 flex items-center justify-center rounded-lg bg-surface hover-chip border border-soft text-muted hover:text-ink transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>

                      {accounts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onRemoveAccount(acc.config.id)}
                          aria-label={`Remover ${acc.config.name}`}
                          title="Remover conta"
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-subtle hover:text-[#e3350d] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Right Column: Live Session Metrics + BRT Server Resets */}
          <aside className="space-y-4">
            <section className="mat-card p-4 space-y-3">
              <h2 className="text-[12.5px] font-semibold text-ink">Sessão local</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="inner-sheet rounded-xl p-3">
                  <div className="text-[10.5px] text-subtle">Uso de RAM</div>
                  <div className="font-mono-num text-[17px] font-semibold text-ink mt-0.5">
                    {formatMem(systemMetrics.totalMemoryMb)}
                  </div>
                </div>
                <div className="inner-sheet rounded-xl p-3">
                  <div className="text-[10.5px] text-subtle">Uso de CPU</div>
                  <div className="font-mono-num text-[17px] font-semibold text-ink mt-0.5">
                    {systemMetrics.cpuPercent.toFixed(1).replace('.', ',')}%
                  </div>
                </div>
              </div>
            </section>

            <section className="mat-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-subtle" aria-hidden="true" />
                  Agenda do Servidor (BRT)
                </h2>
                <span className="font-mono-num text-[10.5px] text-subtle">Brasília</span>
              </div>

              <div className="inner-sheet rounded-xl divide-y divide-[var(--color-rule)]">
                {resets.slice(0, 6).map((r) => (
                  <div
                    key={r.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-[11.5px]"
                  >
                    <div className="min-w-0">
                      <div className="text-ink font-medium truncate">{r.label}</div>
                      <div className="text-[10.5px] text-subtle truncate">{r.scheduleLabel}</div>
                    </div>
                    <span
                      className="font-mono-num text-[11.5px] font-semibold shrink-0"
                      style={{
                        color: r.isUrgent ? 'var(--color-poke)' : 'var(--color-accent-ink)'
                      }}
                    >
                      {formatCountdown(r.remainingMs)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
