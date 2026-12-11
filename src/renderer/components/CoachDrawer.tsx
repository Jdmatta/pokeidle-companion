import {
  Check,
  Clock,
  Copy,
  Crown,
  Flame,
  Info,
  Shield,
  Sparkles,
  Target,
  Zap
} from 'lucide-react';
import { useEffect, useState } from 'react';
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
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const trainerLevel = account.telemetry.trainerLevel ?? account.config.manualLevel;

  const coach = generateLiveCoach({
    trainerLevel,
    hasVip: account.config.hasVip,
    xpPerHour: account.telemetry.xpPerHour,
    seasonalType: account.telemetry.seasonalType,
    activePokemonTypes: account.config.activePokemonTypes,
    inPokemonCenter: account.telemetry.inPokemonCenter,
    disconnected: account.telemetry.disconnected,
    novatoMedianLevel,
    now
  });

  const handleCopyShare = () => {
    const milestoneText = coach.nextMilestone
      ? `Meta: ${coach.nextMilestone.region} (Nv ${coach.nextMilestone.targetLevel}) — ${coach.nextMilestone.progressPct}%`
      : 'Paldea desbloqueada';
    onCopyText(
      `**${account.config.name}** · Nv ${trainerLevel}${account.config.hasVip ? ' [VIP]' : ''}\n${milestoneText}\nAção: ${coach.primaryAction.title}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const tabs: Array<{ id: DrawerTab; label: string; icon: typeof Target }> = [
    { id: 'coach', label: 'Coach', icon: Target },
    { id: 'pokemon', label: 'Poké', icon: Sparkles },
    { id: 'types', label: 'Tipos', icon: Flame },
    { id: 'timers', label: 'BRT', icon: Clock }
  ];

  return (
    <aside
      aria-label="Painel PokeIdle Companion"
      className="w-[352px] h-full bg-[#0c0c1a] border-l border-white/[0.08] flex flex-col shrink-0 select-none"
    >
      {/* Segmented Navigation */}
      <div className="p-2.5 border-b border-white/[0.07]">
        <div
          role="tablist"
          aria-label="Abas do assistente"
          className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#070711] border border-white/[0.06]"
        >
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(t.id)}
                className={`h-8 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-violet-600/25 text-white shadow-[inset_0_0_0_1px_rgba(167,139,250,0.4)]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {activeTab === 'coach' && (
          <div className="space-y-4">
            {/* Compact Trainer Bar */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2 min-w-0">
                <label
                  htmlFor="coach-level-input"
                  className="text-[11px] font-medium text-slate-400 shrink-0"
                >
                  Treinador
                </label>
                <div className="flex items-center rounded-lg bg-[#141428] border border-white/[0.1] focus-within:border-violet-400 px-2 py-1">
                  <span className="text-[10px] font-mono-num text-slate-400 mr-1">Nv</span>
                  <input
                    id="coach-level-input"
                    type="number"
                    min={1}
                    value={trainerLevel}
                    onChange={(e) =>
                      onUpdateAccount({
                        manualLevel: Math.max(1, Number(e.target.value) || 1)
                      })
                    }
                    className="w-14 bg-transparent text-xs font-mono-num font-bold text-white focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                aria-pressed={account.config.hasVip}
                onClick={() => onUpdateAccount({ hasVip: !account.config.hasVip })}
                className={`h-7 flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer shrink-0 ${
                  account.config.hasVip
                    ? 'bg-sky-500/15 text-sky-200 border-sky-400/40'
                    : 'bg-white/[0.04] text-slate-400 border-white/[0.08] hover:text-slate-200'
                }`}
              >
                <Crown className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{account.config.hasVip ? 'VIP +50%' : 'Free'}</span>
              </button>
            </div>

            {/* Hero Action Card */}
            <section
              className={`relative rounded-2xl border p-4 space-y-2 overflow-hidden ${
                coach.primaryAction.severity === 'critical'
                  ? 'bg-gradient-to-br from-rose-500/20 via-[#191326] to-[#131326] border-rose-500/45'
                  : coach.primaryAction.severity === 'warn'
                    ? 'bg-gradient-to-br from-amber-500/15 via-[#191626] to-[#131326] border-amber-400/40'
                    : 'bg-gradient-to-br from-violet-600/20 via-[#16152c] to-[#121224] border-violet-400/35'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-widest text-violet-300">
                <Zap className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Prioridade agora</span>
              </div>
              <h2 className="font-display text-[15px] font-bold text-white leading-snug">
                {coach.primaryAction.title}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {coach.primaryAction.detail}
              </p>
            </section>

            {/* Region Progress Milestone */}
            {coach.nextMilestone && (
              <section className="rounded-xl bg-[#131326] border border-white/[0.08] p-3.5 space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      Próximo marco do Mapa
                    </div>
                    <div className="font-display text-sm font-bold text-white mt-0.5">
                      {coach.nextMilestone.region}{' '}
                      <span className="font-mono-num text-xs text-violet-300 font-semibold">
                        Nv {coach.nextMilestone.targetLevel.toLocaleString('pt-BR')}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-violet-200">
                    {coach.nextMilestone.progressPct}%
                  </span>
                </div>

                <div className="h-2 rounded-full bg-[#080812] overflow-hidden p-[1px]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-600 via-purple-500 to-rose-400 transition-all duration-300"
                    style={{ width: `${Math.max(4, coach.nextMilestone.progressPct)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-num">
                  <span>-{coach.nextMilestone.xpRemaining.toLocaleString('pt-BR')} XP</span>
                  <span className="text-slate-300">
                    {coach.nextMilestone.etaHours !== null
                      ? `~${coach.nextMilestone.etaHours.toFixed(1)}h`
                      : 'Curva cúbica'}
                  </span>
                </div>
              </section>
            )}

            {/* Quick Contextual Tips (max 2, zero checklist clutter) */}
            <section className="rounded-xl bg-[#131326] border border-white/[0.08] divide-y divide-white/[0.06]">
              {coach.quickTips.map((tip) => (
                <div key={tip.id} className="p-3.5 flex items-start gap-2.5">
                  <div
                    className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      tip.severity === 'warn'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-violet-500/15 text-violet-300'
                    }`}
                  >
                    {tip.severity === 'warn' ? (
                      <Shield className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Info className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-slate-100 leading-snug">
                      {tip.title}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{tip.detail}</p>
                  </div>
                </div>
              ))}
            </section>

            {/* Live Next Reset + Share */}
            <div className="space-y-2.5 pt-1">
              <div className="rounded-xl bg-[#131326] border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-violet-400 shrink-0" aria-hidden="true" />
                  <span className="text-[11px] text-slate-300 truncate">
                    {coach.nextReset.label}
                  </span>
                </div>
                <span className="font-mono-num text-xs font-bold text-emerald-300 shrink-0">
                  {formatCountdown(coach.nextReset.remainingMs)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopyShare}
                className="w-full h-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{copied ? 'Status copiado!' : 'Copiar status p/ amigos'}</span>
              </button>
            </div>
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
