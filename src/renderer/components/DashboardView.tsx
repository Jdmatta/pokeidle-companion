import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock,
  Coins,
  Copy,
  Crown,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Users
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AccountConfig, AccountRuntimeState, MAX_ACCOUNTS } from '../../core/types';
import { formatCountdown, getUpcomingResets } from '../../core/wiki/timers';
import { getNextRegionMilestone } from '../../core/wiki/xp';

interface DashboardViewProps {
  accounts: AccountRuntimeState[];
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

export function DashboardView({
  accounts,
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

  const resets = getUpcomingResets(now);
  const nextReset = [...resets].sort((a, b) => a.remainingMs - b.remainingMs)[0];

  const huntingCount = accounts.filter((a) => a.status === 'hunting').length;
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
    <div className="h-full overflow-y-auto bg-hud-grid p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                CENTRAL MULTI-CONTAS
              </h1>
              <span className="font-mono-num text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-200 border border-violet-400/30">
                {accounts.length} / {MAX_ACCOUNTS} slots
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Sessões isoladas em segundo plano sem congelamento · limite de 4 contas do grupo de
              vínculo da Wiki.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyDiscord}
              className="h-9 flex items-center gap-2 px-3.5 rounded-lg bg-[#16162c] hover:bg-[#1e1d38] border border-white/[0.1] text-xs font-semibold text-slate-200 transition-colors duration-150 cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{copied ? 'Copiado p/ Discord' : 'Copiar resumo'}</span>
            </button>

            {accounts.length < MAX_ACCOUNTS && (
              <button
                type="button"
                onClick={onAddAccount}
                className="h-9 flex items-center gap-1.5 px-4 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white shadow-[0_4px_20px_-4px_rgba(124,58,237,0.65)] transition-colors duration-150 cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                <span>Nova conta</span>
              </button>
            )}
          </div>
        </div>

        {/* KPI Status Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#131326]/90 border border-white/[0.08] p-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-emerald-400" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <div className="text-[11px] text-slate-400 font-medium">Contas caçando</div>
              <div className="font-display text-lg font-bold text-white leading-tight font-mono-num">
                {huntingCount}{' '}
                <span className="text-xs font-normal text-slate-400">de {accounts.length}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#131326]/90 border border-white/[0.08] p-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-violet-300" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-slate-400 font-medium truncate">
                {nextReset.label}
              </div>
              <div className="font-mono-num text-base font-bold text-violet-200 leading-tight">
                {formatCountdown(nextReset.remainingMs)}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#131326]/90 border border-white/[0.08] p-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-sky-300" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <div className="text-[11px] text-slate-400 font-medium">Proteção de bandeja</div>
              <div className="text-xs font-semibold text-slate-200 mt-0.5">
                Botão X oculta sem fechar
              </div>
            </div>
          </div>
        </div>

        {/* Critical Alert Banner */}
        {alertAccounts.length > 0 && (
          <div
            role="status"
            className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-xs text-amber-100">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>
                <strong>Ação necessária:</strong>{' '}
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
              className="px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              Abrir conta
            </button>
          </div>
        )}

        {/* Account Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {accounts.map((acc) => {
            const lvl = acc.telemetry.trainerLevel ?? acc.config.manualLevel;
            const milestone = getNextRegionMilestone(lvl, acc.telemetry.xpPerHour);

            const railColor =
              acc.status === 'hunting'
                ? 'bg-emerald-400'
                : acc.status === 'center'
                  ? 'bg-amber-400'
                  : acc.status === 'disconnected'
                    ? 'bg-rose-500'
                    : 'bg-slate-600';

            const statusLabel =
              acc.status === 'hunting'
                ? 'Caçando'
                : acc.status === 'center'
                  ? 'Centro Pokémon'
                  : acc.status === 'disconnected'
                    ? 'Desconectada'
                    : 'Aguardando login';

            const statusPill =
              acc.status === 'hunting'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : acc.status === 'center'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  : acc.status === 'disconnected'
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                    : 'bg-white/[0.05] text-slate-400 border-white/[0.08]';

            return (
              <article
                key={acc.config.id}
                className="relative rounded-2xl bg-[#131326] border border-white/[0.08] hover:border-violet-400/35 transition-colors duration-200 overflow-hidden flex flex-col justify-between"
              >
                <div className={`absolute left-0 top-0 bottom-0 w-1 ${railColor}`} aria-hidden="true" />

                <div className="p-4 pl-5 space-y-4">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <input
                          value={acc.config.name}
                          onChange={(e) =>
                            onUpdateAccount(acc.config.id, { name: e.target.value })
                          }
                          aria-label={`Nome da conta ${acc.config.name}`}
                          className="font-display text-base font-bold text-white bg-transparent border-b border-transparent hover:border-white/20 focus:border-violet-400 focus:outline-none px-0.5 w-44 truncate transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateAccount(acc.config.id, { hasVip: !acc.config.hasVip })
                          }
                          aria-pressed={acc.config.hasVip}
                          title="Alternar VIP (+50% XP e Auto-Catch)"
                          className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide border transition-colors cursor-pointer ${
                            acc.config.hasVip
                              ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                              : 'bg-white/[0.04] text-slate-500 border-white/[0.08] hover:text-slate-300'
                          }`}
                        >
                          <Crown className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                          VIP
                        </button>
                      </div>

                      <div className="text-xs text-slate-400 flex items-center gap-2">
                        <span>
                          Treinador{' '}
                          <strong className="font-mono-num text-slate-100">
                            Nv {lvl.toLocaleString('pt-BR')}
                          </strong>
                        </span>
                        {acc.telemetry.huntName && (
                          <span className="truncate text-violet-200/80">
                            · {acc.telemetry.huntName}
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 whitespace-nowrap ${statusPill}`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-[#0b0b18] border border-white/[0.06] px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                        <TrendingUp className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                        XP / hora
                      </div>
                      <div className="font-mono-num text-sm font-bold text-emerald-300 mt-1">
                        {formatNumber(acc.telemetry.xpPerHour)}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#0b0b18] border border-white/[0.06] px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                        <Coins className="w-3 h-3 text-amber-400" aria-hidden="true" />
                        Gold / hora
                      </div>
                      <div className="font-mono-num text-sm font-bold text-amber-300 mt-1">
                        {formatNumber(acc.telemetry.goldPerHour)}
                      </div>
                    </div>
                  </div>

                  {/* Region Progress */}
                  {milestone && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          Próxima região:{' '}
                          <strong className="text-slate-200">
                            {milestone.region} (Nv {milestone.targetLevel.toLocaleString('pt-BR')})
                          </strong>
                        </span>
                        <span className="font-mono-num text-violet-300 font-semibold">
                          {milestone.progressPct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#0b0b18] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-400 transition-all duration-300"
                          style={{ width: `${Math.max(4, milestone.progressPct)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {acc.lastPokemon && (
                    <div className="flex items-center gap-2 rounded-lg bg-violet-500/10 border border-violet-400/25 px-3 py-2 text-[11px] text-violet-100">
                      <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        Escaneado:{' '}
                        <strong>{acc.lastPokemon.species}</strong> · P{acc.lastPokemon.potency} · q
                        {acc.lastPokemon.quality.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Footer */}
                <div className="px-5 py-3 bg-[#0e0e1e] border-t border-white/[0.06] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenAccount(acc.config.id)}
                      className="h-8 flex items-center gap-1.5 px-3.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition-colors duration-150 cursor-pointer"
                    >
                      <span>Jogar nesta conta</span>
                      <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onReloadAccount(acc.config.id)}
                      aria-label={`Recarregar ${acc.config.name}`}
                      title="Recarregar aba desta conta"
                      className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 transition-colors cursor-pointer"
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
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
