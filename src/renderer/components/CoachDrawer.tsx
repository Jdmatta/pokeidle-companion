import {
  Check,
  Clock,
  Copy,
  Crown,
  Flame,
  Sparkles,
  Target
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
import { PokeOrb } from './PokeOrb';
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

  const buddyTone =
    coach.primaryAction.severity === 'critical'
      ? 'critical'
      : coach.primaryAction.severity === 'warn'
        ? 'warn'
        : 'live';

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
    { id: 'pokemon', label: 'Pokédex', icon: Sparkles },
    { id: 'types', label: 'Tipos', icon: Flame },
    { id: 'timers', label: 'BRT', icon: Clock }
  ];

  return (
    <aside
      aria-label="Painel Poké-Buddy"
      className="w-[364px] h-full bg-white border-l border-[#ebebe7] flex flex-col shrink-0 select-none"
    >
      {/* Segmented Pill Switcher */}
      <div className="px-3.5 py-2.5 border-b border-[#ebebe7]">
        <div
          role="tablist"
          aria-label="Seções do assistente"
          className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[#f5f5f2] border border-black/[0.05]"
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
                className={`h-7 flex items-center justify-center gap-1 rounded-full text-[11px] font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#161615] shadow-[0_1px_4px_rgba(22,22,21,0.1)] ring-1 ring-black/[0.06]'
                    : 'text-[#666660] hover:text-[#161615]'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {activeTab === 'coach' && (
          <div className="space-y-5">
            {/* Poké-Buddy Orb + Speech Bubble (Adam Perlis Buddy motif) */}
            <section className="flex items-start gap-3">
              <PokeOrb size="md" tone={buddyTone} className="mt-1" />
              <div
                className={`flex-1 rounded-[18px] px-3.5 py-3 space-y-1 border ${
                  coach.primaryAction.severity === 'critical'
                    ? 'bg-[#fef1ee] border-[#e3350d]/25'
                    : coach.primaryAction.severity === 'warn'
                      ? 'bg-[#fbf7d1] border-amber-500/25'
                      : 'pill-float'
                }`}
              >
                <div className="text-[13px] font-medium text-[#161615] leading-snug">
                  {coach.primaryAction.title}
                </div>
                <p className="text-[12px] text-[#666660] leading-relaxed">
                  {coach.primaryAction.detail}
                </p>
              </div>
            </section>

            {/* Editorial Hairline Stat Sheet on Warm Stone Mat */}
            <section className="mat-card p-3.5 space-y-3">
              <div className="rounded-2xl bg-white border border-black/[0.05] px-3.5 py-1 divide-y divide-[#ebebe7]">
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <label htmlFor="coach-level-input" className="text-xs text-[#8a8a85]">
                    Treinador
                  </label>
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center rounded-full bg-[#f5f5f2] border border-black/[0.06] focus-within:border-[#161615] px-2.5 py-0.5">
                      <span className="font-mono-num text-[11px] text-[#8a8a85] mr-1">Nv</span>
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
                        className="w-12 bg-transparent font-mono-num text-xs font-medium text-[#161615] focus:outline-none text-right"
                      />
                    </div>

                    <button
                      type="button"
                      aria-pressed={account.config.hasVip}
                      onClick={() => onUpdateAccount({ hasVip: !account.config.hasVip })}
                      className={`h-6 inline-flex items-center gap-1 px-2.5 rounded-full text-[10px] font-medium transition-colors cursor-pointer ${
                        account.config.hasVip
                          ? 'bg-[#f2e97c] text-[#161615]'
                          : 'bg-[#efefeb] text-[#666660] hover:text-[#161615]'
                      }`}
                    >
                      <Crown className="w-2.5 h-2.5" strokeWidth={2} aria-hidden="true" />
                      <span>{account.config.hasVip ? 'VIP +50%' : 'Free'}</span>
                    </button>
                  </div>
                </div>

                {coach.nextMilestone && (
                  <div className="py-2.5 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs text-[#8a8a85]">Próximo marco</span>
                      <span className="text-xs font-medium text-[#161615]">
                        {coach.nextMilestone.region}{' '}
                        <span className="font-mono-num text-[#666660]">
                          Nv {coach.nextMilestone.targetLevel.toLocaleString('pt-BR')}
                        </span>
                      </span>
                    </div>

                    <div className="h-1.5 rounded-full bg-[#efefeb] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#e3350d] transition-all duration-300"
                        style={{ width: `${Math.max(4, coach.nextMilestone.progressPct)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono-num text-[#8a8a85]">
                      <span>Falta {coach.nextMilestone.xpRemaining.toLocaleString('pt-BR')} XP</span>
                      <span className="text-[#161615]">
                        {coach.nextMilestone.etaHours !== null
                          ? `~${coach.nextMilestone.etaHours.toFixed(1)}h`
                          : `${coach.nextMilestone.progressPct}%`}
                      </span>
                    </div>
                  </div>
                )}

                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs text-[#8a8a85] truncate">{coach.nextReset.label}</span>
                  <span className="font-mono-num text-xs font-medium text-[#e3350d] shrink-0">
                    {formatCountdown(coach.nextReset.remainingMs)}
                  </span>
                </div>
              </div>
            </section>

            {/* Concise Editorial Tips (max 2, calm hairline separation) */}
            <section className="divide-y divide-[#ebebe7] border-t border-b border-[#ebebe7]">
              {coach.quickTips.map((tip, idx) => (
                <div key={tip.id} className="py-3 flex items-start gap-3">
                  <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-[#efefeb] text-[#666660] mt-0.5 shrink-0">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-medium text-[#161615] leading-snug">
                      {tip.title}
                    </div>
                    <p className="text-[11px] text-[#666660] leading-relaxed">{tip.detail}</p>
                  </div>
                </div>
              ))}
            </section>

            <button
              type="button"
              onClick={handleCopyShare}
              className="w-full h-9 rounded-full bg-[#f5f5f2] hover:bg-[#efefeb] border border-black/[0.06] text-xs font-medium text-[#161615] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#666660]" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{copied ? 'Status copiado' : 'Copiar status p/ amigos'}</span>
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
