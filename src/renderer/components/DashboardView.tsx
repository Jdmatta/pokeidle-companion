import {
  AlertTriangle,
  Copy,
  Crown,
  ExternalLink,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import { useState } from 'react';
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
  const resets = getUpcomingResets();
  const nextReset = [...resets].sort((a, b) => a.remainingMs - b.remainingMs)[0];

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
    onCopySummary(`📊 **PokeIdle Companion — Resumo**\n${lines.join('\n')}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="h-full overflow-y-auto p-6 bg-[#0b0f17]">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              Painel Multi-Contas
              <span className="text-xs font-normal px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                {accounts.length}/{MAX_ACCOUNTS} contas (limite grupo de vínculo da Wiki)
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Todas as contas continuam rodando em segundo plano mesmo minimizadas na bandeja.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyDiscord}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? 'Copiado!' : 'Copiar resumo Discord'}</span>
            </button>

            {accounts.length < MAX_ACCOUNTS && (
              <button
                onClick={onAddAccount}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova conta</span>
              </button>
            )}
          </div>
        </div>

        {alertAccounts.length > 0 && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Atenção:</strong>{' '}
                {alertAccounts
                  .map(
                    (a) =>
                      `${a.config.name} (${a.status === 'disconnected' ? 'desconectada' : 'Centro Pokémon'})`
                  )
                  .join(', ')}
              </span>
            </div>
            <button
              onClick={() => onOpenAccount(alertAccounts[0].config.id)}
              className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer shrink-0"
            >
              Ir para conta
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {accounts.map((acc) => {
            const lvl = acc.telemetry.trainerLevel ?? acc.config.manualLevel;
            const milestone = getNextRegionMilestone(lvl, acc.telemetry.xpPerHour);
            const statusLabel =
              acc.status === 'hunting'
                ? 'Caçando'
                : acc.status === 'center'
                  ? 'Centro Pokémon'
                  : acc.status === 'disconnected'
                    ? 'Desconectada'
                    : 'Carregando';

            const statusBadge =
              acc.status === 'hunting'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : acc.status === 'center'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  : acc.status === 'disconnected'
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                    : 'bg-slate-800 text-slate-300 border-slate-700';

            return (
              <div
                key={acc.config.id}
                className="rounded-xl bg-[#131a26] border border-[#233047] p-4 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <input
                        value={acc.config.name}
                        onChange={(e) =>
                          onUpdateAccount(acc.config.id, { name: e.target.value })
                        }
                        aria-label="Nome da conta"
                        className="bg-transparent border-b border-transparent hover:border-slate-700 focus:border-emerald-500 focus:outline-none text-sm font-bold text-white px-0.5 w-44 truncate"
                      />
                      <button
                        onClick={() =>
                          onUpdateAccount(acc.config.id, { hasVip: !acc.config.hasVip })
                        }
                        title="Alternar status VIP (+50% XP e Auto-Catch)"
                        className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                          acc.config.hasVip
                            ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                            : 'bg-slate-800 text-slate-500 border-slate-700'
                        }`}
                      >
                        <Crown className="w-3 h-3" />
                        VIP
                      </button>
                    </div>
                    <div className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                      <span>
                        Treinador Nv{' '}
                        <strong className="text-slate-200">{lvl.toLocaleString('pt-BR')}</strong>
                      </span>
                      {acc.telemetry.huntName && (
                        <span className="truncate text-slate-300">
                          · {acc.telemetry.huntName}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${statusBadge}`}
                  >
                    {statusLabel}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg bg-[#0d131d] border border-slate-800/80 p-2">
                    <div className="text-[10px] text-slate-400">XP / hora</div>
                    <div className="font-mono font-semibold text-emerald-300 mt-0.5">
                      {formatNumber(acc.telemetry.xpPerHour)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#0d131d] border border-slate-800/80 p-2">
                    <div className="text-[10px] text-slate-400">Gold / hora</div>
                    <div className="font-mono font-semibold text-amber-300 mt-0.5">
                      {formatNumber(acc.telemetry.goldPerHour)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#0d131d] border border-slate-800/80 p-2">
                    <div className="text-[10px] text-slate-400">Próxima região</div>
                    <div className="font-semibold text-slate-200 mt-0.5 truncate">
                      {milestone ? `${milestone.region} (${milestone.targetLevel})` : 'Paldea+'}
                    </div>
                  </div>
                </div>

                {acc.lastPokemon && (
                  <div className="text-xs rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1.5 text-emerald-200 flex items-center justify-between">
                    <span>
                      Último analisado:{' '}
                      <strong>
                        {acc.lastPokemon.isShiny ? '✨ ' : ''}
                        {acc.lastPokemon.species}
                      </strong>{' '}
                      (P{acc.lastPokemon.potency} · q{acc.lastPokemon.quality.toFixed(2)})
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onOpenAccount(acc.config.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-xs font-semibold text-white transition cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir conta</span>
                    </button>
                    <button
                      onClick={() => onReloadAccount(acc.config.id)}
                      title="Recarregar aba desta conta"
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {accounts.length > 1 && (
                    <button
                      onClick={() => onRemoveAccount(acc.config.id)}
                      title="Remover conta"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-[#131a26] border border-[#233047] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>
              <strong>Próxima virada BRT:</strong> {nextReset.label} em{' '}
              <span className="font-mono text-emerald-300">
                {formatCountdown(nextReset.remainingMs)}
              </span>
            </span>
          </div>
          <span className="text-slate-400">
            Dica: clique no X da janela para minimizar para a bandeja sem fechar o jogo.
          </span>
        </div>
      </div>
    </div>
  );
}
