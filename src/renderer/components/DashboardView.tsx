import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  Crown,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AccountConfig, AccountRuntimeState, MAX_ACCOUNTS } from '../../core/types';
import { formatCountdown, getUpcomingResets } from '../../core/wiki/timers';
import { getNextRegionMilestone } from '../../core/wiki/xp';
import { PokeOrb } from './PokeOrb';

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
    <div className="h-full overflow-y-auto bg-white px-7 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Editorial Hero Header — 4-corner breathing rhythm inspired by adamperlis.com */}
        <section className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-[#ebebe7]">
          <div className="flex items-start gap-4">
            <PokeOrb
              size="lg"
              tone={alertAccounts.length > 0 ? 'warn' : huntingCount > 0 ? 'live' : 'neutral'}
              className="mt-0.5"
            />
            <div className="space-y-1">
              <h1 className="text-[22px] font-medium tracking-[-0.02em] text-[#161615] leading-tight">
                Suas contas no PokeIdle
              </h1>
              <p className="text-[13px] text-[#666660] max-w-md leading-relaxed">
                Sessões isoladas rodando em segundo plano sem congelamento. Fechar no X envia para a
                bandeja automaticamente.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyDiscord}
              className="h-9 flex items-center gap-1.5 px-3.5 rounded-full bg-[#f5f5f2] hover:bg-[#efefeb] border border-black/[0.06] text-xs font-medium text-[#161615] transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#666660]" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{copied ? 'Copiado p/ Discord' : 'Copiar resumo'}</span>
            </button>

            {accounts.length < MAX_ACCOUNTS && (
              <button
                type="button"
                onClick={onAddAccount}
                className="h-9 flex items-center gap-1.5 px-4 rounded-full bg-[#161615] hover:bg-[#2b2b29] text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Nova conta</span>
              </button>
            )}
          </div>
        </section>

        {/* Minimal Hairline Telemetry Strip (Adam Perlis 4-row / horizontal stat table feel) */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex items-baseline justify-between py-2.5 border-b border-[#ebebe7]">
            <span className="text-xs text-[#8a8a85]">Grupo de vínculo</span>
            <span className="font-mono-num text-sm font-medium text-[#161615]">
              {accounts.length} / {MAX_ACCOUNTS} contas
            </span>
          </div>
          <div className="flex items-baseline justify-between py-2.5 border-b border-[#ebebe7]">
            <span className="text-xs text-[#8a8a85]">Caçando agora</span>
            <span className="font-mono-num text-sm font-medium text-[#161615]">
              {huntingCount} {huntingCount === 1 ? 'ativa' : 'ativas'}
            </span>
          </div>
          <div className="flex items-baseline justify-between py-2.5 border-b border-[#ebebe7] gap-3">
            <span className="text-xs text-[#8a8a85] truncate">{nextReset.label}</span>
            <span className="font-mono-num text-sm font-medium text-[#e3350d] shrink-0">
              {formatCountdown(nextReset.remainingMs)}
            </span>
          </div>
        </section>

        {/* Alert Pill Banner */}
        {alertAccounts.length > 0 && (
          <div
            role="status"
            className="rounded-2xl bg-[#fef1ee] border border-[#e3350d]/20 px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-xs text-[#991b1b]">
              <AlertCircle className="w-4 h-4 text-[#e3350d] shrink-0" strokeWidth={1.75} aria-hidden="true" />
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
              className="px-3 py-1 rounded-full bg-white hover:bg-[#f5f5f2] border border-black/[0.08] text-xs font-medium text-[#161615] transition-colors cursor-pointer shrink-0"
            >
              Abrir conta
            </button>
          </div>
        )}

        {/* Gallery Mat Account Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {accounts.map((acc, idx) => {
            const lvl = acc.telemetry.trainerLevel ?? acc.config.manualLevel;
            const milestone = getNextRegionMilestone(lvl, acc.telemetry.xpPerHour);
            const num = String(idx + 1).padStart(2, '0');

            const statusMeta =
              acc.status === 'hunting'
                ? { label: 'Caçando', pill: 'bg-[#eaf6ef] text-[#166534]', dot: 'bg-emerald-500' }
                : acc.status === 'center'
                  ? { label: 'Centro Pokémon', pill: 'bg-[#fbf7d1] text-[#7c5c00]', dot: 'bg-amber-500' }
                  : acc.status === 'disconnected'
                    ? { label: 'Desconectada', pill: 'bg-[#fef1ee] text-[#c8281d]', dot: 'bg-[#e3350d]' }
                    : { label: 'Aguardando login', pill: 'bg-[#efefeb] text-[#666660]', dot: 'bg-[#8a8a85]' };

            return (
              <article
                key={acc.config.id}
                className="mat-card p-4 flex flex-col justify-between gap-4 transition-shadow duration-200 hover:shadow-[0_12px_28px_-16px_rgba(22,22,21,0.18)]"
              >
                {/* Top Meta Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-num text-[11px] font-medium px-2 py-1 rounded-full bg-[#efefeb] text-[#666660] shrink-0">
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
                          className="text-sm font-medium text-[#161615] bg-transparent border-b border-transparent hover:border-[#c6c6c0] focus:border-[#161615] focus:outline-none w-36 truncate transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateAccount(acc.config.id, { hasVip: !acc.config.hasVip })
                          }
                          aria-pressed={acc.config.hasVip}
                          title="Alternar VIP (+50% XP e Auto-Catch)"
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors cursor-pointer ${
                            acc.config.hasVip
                              ? 'bg-[#f2e97c] text-[#161615]'
                              : 'bg-[#efefeb] text-[#8a8a85] hover:text-[#161615]'
                          }`}
                        >
                          <Crown className="w-2.5 h-2.5" strokeWidth={2} aria-hidden="true" />
                          VIP
                        </button>
                      </div>
                      <div className="text-xs text-[#666660] mt-0.5 truncate">
                        Treinador{' '}
                        <span className="font-mono-num text-[#161615] font-medium">
                          Nv {lvl.toLocaleString('pt-BR')}
                        </span>
                        {acc.telemetry.huntName ? ` · ${acc.telemetry.huntName}` : ''}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ${statusMeta.pill}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} aria-hidden="true" />
                    {statusMeta.label}
                  </span>
                </div>

                {/* Inner Crisp White Stat Sheet */}
                <div className="rounded-2xl bg-white border border-black/[0.05] px-4 py-3 space-y-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                  <div className="flex items-center justify-between text-xs pb-2 border-b border-[#ebebe7]">
                    <span className="text-[#8a8a85]">XP / hora</span>
                    <span className="font-mono-num font-medium text-[#161615]">
                      {formatNumber(acc.telemetry.xpPerHour)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pb-2 border-b border-[#ebebe7]">
                    <span className="text-[#8a8a85]">Gold / hora</span>
                    <span className="font-mono-num font-medium text-[#161615]">
                      {formatNumber(acc.telemetry.goldPerHour)}
                    </span>
                  </div>
                  {milestone && (
                    <div className="space-y-1.5 pt-0.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#8a8a85]">
                          Próxima região ·{' '}
                          <span className="text-[#161615] font-medium">
                            {milestone.region} ({milestone.targetLevel.toLocaleString('pt-BR')})
                          </span>
                        </span>
                        <span className="font-mono-num text-[11px] text-[#666660]">
                          {milestone.progressPct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#efefeb] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#e3350d] transition-all duration-300"
                          style={{ width: `${Math.max(4, milestone.progressPct)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {acc.lastPokemon && (
                    <div className="pt-2 border-t border-[#ebebe7] flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1.5 text-[#8b3dcc] bg-[#f2e6fc] px-2.5 py-0.5 rounded-full font-medium">
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        {acc.lastPokemon.species} · P{acc.lastPokemon.potency} · q
                        {acc.lastPokemon.quality.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenAccount(acc.config.id)}
                      className="h-8 flex items-center gap-1.5 px-3.5 rounded-full bg-[#161615] hover:bg-[#2c2c2a] text-xs font-medium text-white transition-colors cursor-pointer"
                    >
                      <span>Abrir conta</span>
                      <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onReloadAccount(acc.config.id)}
                      aria-label={`Recarregar ${acc.config.name}`}
                      title="Recarregar aba desta conta"
                      className="w-8 h-8 flex items-center justify-center rounded-full bg-white hover:bg-[#efefeb] border border-black/[0.06] text-[#666660] hover:text-[#161615] transition-colors cursor-pointer"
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
                      className="w-8 h-8 flex items-center justify-center rounded-full text-[#8a8a85] hover:text-[#e3350d] hover:bg-[#fef1ee] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </div>
  );
}
