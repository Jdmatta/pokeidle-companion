import { Clock, Copy, Crown, Flame, Shield, Sparkles, Target } from 'lucide-react';
import { useState } from 'react';
import {
  AccountConfig,
  AccountRuntimeState,
  DrawerTab,
  ParsedPokemonSheet,
  PokemonType
} from '../../core/types';
import { generateLiveCoach } from '../../core/wiki/coach';
import { formatCountdown } from '../../core/wiki/timers';
import { PokemonTab } from './PokemonTab';
import { TimersTab } from './TimersTab';
import { TypesTab } from './TypesTab';

interface CoachDrawerProps {
  account: AccountRuntimeState;
  activeTab: DrawerTab;
  novatoMedianLevel: number;
  onChangeTab: (tab: DrawerTab) => void;
  onUpdateAccount: (patch: Partial<AccountConfig>) => void;
  onInspectManualPokemon: (sheet: ParsedPokemonSheet) => void;
  onCopyText: (text: string) => void;
}

export function CoachDrawer({
  account,
  activeTab,
  novatoMedianLevel,
  onChangeTab,
  onUpdateAccount,
  onInspectManualPokemon,
  onCopyText
}: CoachDrawerProps) {
  const [copied, setCopied] = useState(false);
  const trainerLevel = account.telemetry.trainerLevel ?? account.config.manualLevel;

  const coach = generateLiveCoach({
    trainerLevel,
    hasVip: account.config.hasVip,
    xpPerHour: account.telemetry.xpPerHour,
    seasonalType: account.telemetry.seasonalType,
    activePokemonTypes: account.config.activePokemonTypes,
    inPokemonCenter: account.telemetry.inPokemonCenter,
    disconnected: account.telemetry.disconnected,
    novatoMedianLevel
  });

  const handleCopyShare = () => {
    const milestoneText = coach.nextMilestone
      ? `Meta: ${coach.nextMilestone.region} (Nv ${coach.nextMilestone.targetLevel}) — ${coach.nextMilestone.progressPct}%`
      : 'Paldea desbloqueada';
    onCopyText(
      `🎮 **${account.config.name}** · Nv ${trainerLevel}${account.config.hasVip ? ' [VIP]' : ''}\n${milestoneText}\n💡 ${coach.primaryAction.title}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const tabs: Array<{ id: DrawerTab; label: string; icon: typeof Target }> = [
    { id: 'coach', label: 'Coach', icon: Target },
    { id: 'pokemon', label: 'Pokémon', icon: Sparkles },
    { id: 'types', label: 'Tipos', icon: Flame },
    { id: 'timers', label: 'Relógios', icon: Clock }
  ];

  return (
    <aside className="w-[360px] h-full bg-[#0e1420] border-l border-[#1e293b] flex flex-col shrink-0">
      <div className="p-2 border-b border-[#1e293b] grid grid-cols-4 gap-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onChangeTab(t.id)}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === 'coach' && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-[#131a26] border border-[#233047] p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Nível:</span>
                <input
                  type="number"
                  min={1}
                  value={trainerLevel}
                  onChange={(e) =>
                    onUpdateAccount({
                      manualLevel: Math.max(1, Number(e.target.value) || 1)
                    })
                  }
                  className="w-20 bg-[#0b0f17] border border-slate-700 rounded px-2 py-0.5 text-white font-mono font-bold"
                />
              </div>

              <button
                onClick={() => onUpdateAccount({ hasVip: !account.config.hasVip })}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                  account.config.hasVip
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                <Crown className="w-3 h-3" />
                {account.config.hasVip ? 'VIP +50% XP' : 'Sem VIP'}
              </button>
            </div>

            <div
              className={`rounded-xl border p-3.5 space-y-1.5 ${
                coach.primaryAction.severity === 'critical'
                  ? 'bg-rose-500/15 border-rose-500/40'
                  : coach.primaryAction.severity === 'warn'
                    ? 'bg-amber-500/15 border-amber-500/40'
                    : 'bg-emerald-500/10 border-emerald-500/35'
              }`}
            >
              <div className="text-[10px] uppercase tracking-wider font-bold text-emerald-300">
                Ação de agora
              </div>
              <div className="text-sm font-bold text-white">{coach.primaryAction.title}</div>
              <p className="text-slate-200 leading-relaxed text-[11px]">
                {coach.primaryAction.detail}
              </p>
            </div>

            {coach.nextMilestone && (
              <div className="rounded-xl bg-[#131a26] border border-[#233047] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">
                    Meta: {coach.nextMilestone.region} (Nv{' '}
                    {coach.nextMilestone.targetLevel.toLocaleString('pt-BR')})
                  </span>
                  <span className="font-mono text-emerald-300">
                    {coach.nextMilestone.progressPct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#0b0f17] overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${Math.max(3, coach.nextMilestone.progressPct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    Falta {coach.nextMilestone.xpRemaining.toLocaleString('pt-BR')} XP
                  </span>
                  <span>
                    {coach.nextMilestone.etaHours !== null
                      ? `~${coach.nextMilestone.etaHours.toFixed(1)}h no ritmo atual`
                      : 'Curva cúbica'}
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {coach.quickTips.map((tip) => (
                <div
                  key={tip.id}
                  className="rounded-xl bg-[#131a26] border border-[#233047] p-3 space-y-1"
                >
                  <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>{tip.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{tip.detail}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#131a26] border border-[#233047] p-3 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">
                Próx. virada: <strong className="text-slate-200">{coach.nextReset.label}</strong>
              </span>
              <span className="font-mono text-emerald-300">
                {formatCountdown(coach.nextReset.remainingMs)}
              </span>
            </div>

            <button
              onClick={handleCopyShare}
              className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? 'Resumo copiado!' : 'Copiar status para amigos'}</span>
            </button>
          </div>
        )}

        {activeTab === 'pokemon' && (
          <PokemonTab
            account={account}
            onInspectManual={onInspectManualPokemon}
            onSelectFromHistory={onInspectManualPokemon}
          />
        )}

        {activeTab === 'types' && (
          <TypesTab
            account={account}
            novatoMedianLevel={novatoMedianLevel}
            onUpdateTypes={(types: PokemonType[]) =>
              onUpdateAccount({ activePokemonTypes: types })
            }
          />
        )}

        {activeTab === 'timers' && <TimersTab />}
      </div>
    </aside>
  );
}
