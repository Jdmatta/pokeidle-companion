import {
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Crown,
  Flame,
  GraduationCap,
  MessageCircle,
  Sparkles,
  Target,
  Tv,
  Zap
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AccountAutomationConfig,
  AccountConfig,
  AccountRuntimeState,
  CoachAiConfig,
  CoachChatMessage,
  DrawerTab,
  ParsedPokemonSheet,
  PokemonType
} from '../../core/types';
import { calculateCaptureTable, EvolutionStage } from '../../core/wiki/capture';
import { generateLiveCoach } from '../../core/wiki/coach';
import { STUDY_MODULES } from '../../core/wiki/study-guide';
import { formatCountdown } from '../../core/wiki/timers';
import { combineXpMultipliers } from '../../core/wiki/xp';
import { AutoTab } from './AutoTab';
import { CoachChatTab } from './CoachChatTab';
import { LivesTab } from './LivesTab';
import { PokeOrb } from './PokeOrb';
import { PokemonTab } from './PokemonTab';
import { TimersTab } from './TimersTab';
import { TypesTab } from './TypesTab';

interface CoachDrawerProps {
  account: AccountRuntimeState;
  activeTab: DrawerTab;
  aiConfig: CoachAiConfig;
  novatoMedianLevel: number;
  onChangeTab: (tab: DrawerTab) => void;
  onUpdateAccount: (patch: Partial<AccountConfig>) => void;
  onUpdateAutomation: (patch: Partial<AccountAutomationConfig>) => void;
  onTriggerManualRecovery: () => void;
  onTriggerManualBuy: () => void;
  onResetDeathLoop: () => void;
  onOpenLiveChannel: (url: string, external: boolean) => void;
  onAskCoach: (
    question: string,
    history: CoachChatMessage[]
  ) => Promise<{ content: string; sources: string[]; engineLabel: string }>;
  onOpenSettings: () => void;
  onInspectManualPokemon: (sheet: ParsedPokemonSheet) => void;
  onCopyText: (text: string) => void;
}

const STAGE_OPTIONS: ReadonlyArray<{ id: EvolutionStage; label: string }> = [
  { id: 'stage1_of_3', label: '1ª de 3' },
  { id: 'middle_or_1_of_2', label: 'Meio / 2' },
  { id: 'final_or_single', label: 'Final' }
];

export function CoachDrawer({
  account,
  activeTab,
  aiConfig,
  novatoMedianLevel,
  onChangeTab,
  onUpdateAccount,
  onUpdateAutomation,
  onTriggerManualRecovery,
  onTriggerManualBuy,
  onResetDeathLoop,
  onOpenLiveChannel,
  onAskCoach,
  onOpenSettings,
  onInspectManualPokemon,
  onCopyText
}: CoachDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [coachView, setCoachView] = useState<'live' | 'chat' | 'studies'>('live');
  const [chatByAccount, setChatByAccount] = useState<Record<string, CoachChatMessage[]>>({});
  const [now, setNow] = useState(() => new Date());

  // XP Multiplier Lab state
  const [xpBoostShop, setXpBoostShop] = useState(false);
  const [xpGuild, setXpGuild] = useState(false);
  const [xpTwitch, setXpTwitch] = useState(false);
  const [xpKick, setXpKick] = useState(false);
  const [xpSacrifice, setXpSacrifice] = useState(false);
  const [xpAtrasados, setXpAtrasados] = useState(false);

  // Capture ROI Study state
  const [captureStage, setCaptureStage] = useState<EvolutionStage>('stage1_of_3');
  const [capShopBoost, setCapShopBoost] = useState(false);
  const [capTwitch, setCapTwitch] = useState(false);
  const [capKick, setCapKick] = useState(false);
  const [capSafari, setCapSafari] = useState(false);

  // Open study module accordion
  const [openModuleId, setOpenModuleId] = useState<string | null>(STUDY_MODULES[0]?.id ?? null);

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

  const atrasadosFactor = trainerLevel < 3000 ? 500 : 10;
  const xpFactors: number[] = [];
  if (account.config.hasVip) xpFactors.push(1.5);
  if (xpBoostShop) xpFactors.push(1.5);
  if (xpGuild) xpFactors.push(1.1);
  if (xpTwitch) xpFactors.push(1.15);
  if (xpKick) xpFactors.push(1.15);
  if (xpSacrifice) xpFactors.push(1.2);
  if (xpAtrasados) xpFactors.push(atrasadosFactor);
  const totalXpMultiplier = combineXpMultipliers(xpFactors);

  const captureRows = calculateCaptureTable(captureStage, {
    captureBoostShop: capShopBoost,
    twitchBoost: capTwitch,
    kickBoost: capKick,
    safariBonus: capSafari
  });
  const bestGoldCost = Math.min(
    ...captureRows.filter((r) => r.avgGoldCost !== null).map((r) => r.avgGoldCost as number)
  );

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
    { id: 'auto', label: 'Auto', icon: Bot },
    { id: 'lives', label: 'Lives', icon: Tv },
    { id: 'types', label: 'Tipos', icon: Flame },
    { id: 'timers', label: 'BRT', icon: Clock }
  ];

  const autoActive =
    account.config.automation.autoRecoverEnabled || account.config.automation.autoBuyEnabled;
  const hasLiveChannelNow =
    (account.telemetry.liveBonuses.twitch?.officials.some((c) => c.isLive && c.pointsActive) ??
      false) ||
    (account.telemetry.liveBonuses.kick?.officials.some((c) => c.isLive && c.pointsActive) ?? false);

  return (
    <aside
      aria-label="Painel Poké-Buddy"
      className="w-[372px] h-full bg-canvas border-l border-rule flex flex-col shrink-0 select-none"
    >
      {/* 6-Tab Compact Icon+Label Switcher */}
      <div className="px-3 py-2 border-b border-rule">
        <div
          role="tablist"
          aria-label="Seções do assistente"
          className="grid grid-cols-6 gap-0.5 p-1 rounded-2xl bg-wash border border-soft"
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
                className={`relative h-10 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[9.5px] font-medium transition-all duration-150 cursor-pointer whitespace-nowrap px-0.5 ${
                  active
                    ? 'bg-surface text-ink shadow-xs border border-soft'
                    : 'text-muted hover:text-ink border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{t.label}</span>
                {t.id === 'auto' && autoActive && (
                  <span
                    className={`absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full ${
                      account.automationRuntime.phase === 'paused_loop'
                        ? 'bg-[#e3350d]'
                        : 'bg-emerald-500'
                    }`}
                    aria-hidden="true"
                  />
                )}
                {t.id === 'lives' && hasLiveChannelNow && (
                  <span
                    className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {activeTab === 'coach' && (
          <div className="space-y-4">
            {/* Sub-switcher: Ao vivo | Chat | Estudos */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-wash border border-soft">
              <button
                type="button"
                aria-pressed={coachView === 'live'}
                onClick={() => setCoachView('live')}
                className={`h-7 rounded-full text-[11px] font-medium flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  coachView === 'live'
                    ? 'bg-surface text-ink shadow-xs border border-soft'
                    : 'text-muted hover:text-ink border border-transparent'
                }`}
              >
                <Zap className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                <span>Ao vivo</span>
              </button>
              <button
                type="button"
                aria-pressed={coachView === 'chat'}
                onClick={() => setCoachView('chat')}
                className={`h-7 rounded-full text-[11px] font-medium flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  coachView === 'chat'
                    ? 'bg-surface text-ink shadow-xs border border-soft'
                    : 'text-muted hover:text-ink border border-transparent'
                }`}
              >
                <MessageCircle className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                <span>Chat IA</span>
              </button>
              <button
                type="button"
                aria-pressed={coachView === 'studies'}
                onClick={() => setCoachView('studies')}
                className={`h-7 rounded-full text-[11px] font-medium flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  coachView === 'studies'
                    ? 'bg-surface text-ink shadow-xs border border-soft'
                    : 'text-muted hover:text-ink border border-transparent'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Estudos</span>
              </button>
            </div>

            {coachView === 'chat' ? (
              <CoachChatTab
                account={account}
                aiConfig={aiConfig}
                messages={chatByAccount[account.config.id] ?? []}
                onMessagesChange={(next) =>
                  setChatByAccount((prev) => ({ ...prev, [account.config.id]: next }))
                }
                onAskCoach={onAskCoach}
                onOpenSettings={onOpenSettings}
              />
            ) : coachView === 'live' ? (
              <div className="space-y-5">
                {/* Poké-Buddy Orb + Speech Bubble */}
                <section className="flex items-start gap-3">
                  <PokeOrb size="md" tone={buddyTone} className="mt-1" />
                  <div
                    className={`flex-1 rounded-[18px] px-3.5 py-3 space-y-1 border ${
                      coach.primaryAction.severity === 'critical' ||
                      coach.primaryAction.severity === 'warn'
                        ? ''
                        : 'pill-float'
                    }`}
                    style={
                      coach.primaryAction.severity === 'critical'
                        ? {
                            backgroundColor: 'var(--color-poke-soft)',
                            borderColor: 'var(--color-poke)'
                          }
                        : coach.primaryAction.severity === 'warn'
                          ? {
                              backgroundColor: 'var(--color-sun-soft)',
                              borderColor: 'var(--color-sun)'
                            }
                          : undefined
                    }
                  >
                    <div className="text-[13px] font-medium text-ink leading-snug">
                      {coach.primaryAction.title}
                    </div>
                    <p className="text-[12px] text-muted leading-relaxed">
                      {coach.primaryAction.detail}
                    </p>
                  </div>
                </section>

                {/* Editorial Hairline Stat Sheet on Mat */}
                <section className="mat-card p-3.5 space-y-3">
                  <div className="inner-sheet rounded-2xl px-3.5 py-1 divide-y divide-[var(--color-rule)]">
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <label htmlFor="coach-level-input" className="text-xs text-subtle">
                        Treinador
                      </label>
                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center rounded-full bg-wash border border-soft focus-within:border-[var(--color-ink)] px-2.5 py-0.5">
                          <span className="font-mono-num text-[11px] text-subtle mr-1">Nv</span>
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
                            className="w-12 bg-transparent font-mono-num text-xs font-medium text-ink focus:outline-none text-right"
                          />
                        </div>

                        <button
                          type="button"
                          aria-pressed={account.config.hasVip}
                          onClick={() => onUpdateAccount({ hasVip: !account.config.hasVip })}
                          style={
                            account.config.hasVip
                              ? { backgroundColor: 'var(--color-sun)', color: '#161615' }
                              : undefined
                          }
                          className={`h-6 inline-flex items-center gap-1 px-2.5 rounded-full text-[10px] font-medium transition-colors cursor-pointer ${
                            account.config.hasVip
                              ? ''
                              : 'bg-chip text-muted hover:text-ink'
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
                          <span className="text-xs text-subtle">Próximo marco</span>
                          <span className="text-xs font-medium text-ink">
                            {coach.nextMilestone.region}{' '}
                            <span className="font-mono-num text-muted">
                              Nv {coach.nextMilestone.targetLevel.toLocaleString('pt-BR')}
                            </span>
                          </span>
                        </div>

                        <div className="h-1.5 rounded-full bg-chip overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(4, coach.nextMilestone.progressPct)}%`,
                              backgroundColor: 'var(--color-poke)'
                            }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-mono-num text-subtle">
                          <span>
                            Falta {coach.nextMilestone.xpRemaining.toLocaleString('pt-BR')} XP
                          </span>
                          <span className="text-ink">
                            {coach.nextMilestone.etaHours !== null
                              ? `~${coach.nextMilestone.etaHours.toFixed(1)}h`
                              : `${coach.nextMilestone.progressPct}%`}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-xs text-subtle truncate">{coach.nextReset.label}</span>
                      <span
                        className="font-mono-num text-xs font-medium shrink-0"
                        style={{ color: 'var(--color-poke)' }}
                      >
                        {formatCountdown(coach.nextReset.remainingMs)}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Concise Editorial Tips (max 2) */}
                <section className="divide-y divide-[var(--color-rule)] border-t border-b border-rule">
                  {coach.quickTips.map((tip, idx) => (
                    <div key={tip.id} className="py-3 flex items-start gap-3">
                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-chip text-muted mt-0.5 shrink-0">
                        0{idx + 1}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-medium text-ink leading-snug">{tip.title}</div>
                        <p className="text-[11px] text-muted leading-relaxed">{tip.detail}</p>
                      </div>
                    </div>
                  ))}
                </section>

                <button
                  type="button"
                  onClick={handleCopyShare}
                  className="w-full h-9 rounded-full bg-wash hover-chip border border-soft text-xs font-medium text-ink flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <Check
                      className="w-3.5 h-3.5 text-emerald-500"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy
                      className="w-3.5 h-3.5 text-muted"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                  <span>{copied ? 'Status copiado' : 'Copiar status p/ amigos'}</span>
                </button>
              </div>
            ) : (
              /* ESTUDOS TAB — Deep Wiki Calculators & Tactical Modules */
              <div className="space-y-4 text-xs">
                {/* 01 · Laboratório de Multiplicador de XP */}
                <section className="mat-card p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink flex items-center gap-1.5">
                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-chip text-muted">
                        01
                      </span>
                      Multiplicador de XP
                    </span>
                    <span
                      className="font-mono-num text-sm font-semibold px-2.5 py-0.5 rounded-full"
                      style={{
                        backgroundColor: 'var(--color-sun-soft)',
                        color: 'var(--color-sun-ink)'
                      }}
                    >
                      ×
                      {totalXpMultiplier >= 100
                        ? Math.round(totalXpMultiplier).toLocaleString('pt-BR')
                        : totalXpMultiplier.toFixed(2).replace('.', ',')}
                    </span>
                  </div>

                  <p className="text-[11px] text-muted leading-snug">
                    Todos os boosts da Wiki se multiplicam entre si (nunca somam). VIP vem do
                    perfil da conta.
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        {
                          label: 'VIP ×1,5',
                          active: account.config.hasVip,
                          onToggle: () => onUpdateAccount({ hasVip: !account.config.hasVip })
                        },
                        {
                          label: 'XP Boost ×1,5',
                          active: xpBoostShop,
                          onToggle: () => setXpBoostShop((v) => !v)
                        },
                        {
                          label: 'Guild ×1,1',
                          active: xpGuild,
                          onToggle: () => setXpGuild((v) => !v)
                        },
                        {
                          label: 'Twitch ×1,15',
                          active: xpTwitch,
                          onToggle: () => setXpTwitch((v) => !v)
                        },
                        {
                          label: 'Kick ×1,15',
                          active: xpKick,
                          onToggle: () => setXpKick((v) => !v)
                        },
                        {
                          label: 'Sacrifício ×1,2',
                          active: xpSacrifice,
                          onToggle: () => setXpSacrifice((v) => !v)
                        },
                        {
                          label: `Atrasados ×${atrasadosFactor}`,
                          active: xpAtrasados,
                          onToggle: () => setXpAtrasados((v) => !v)
                        }
                      ] as const
                    ).map((b) => (
                      <button
                        key={b.label}
                        type="button"
                        aria-pressed={b.active}
                        onClick={b.onToggle}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium border transition-colors cursor-pointer ${
                          b.active
                            ? 'btn-cta border-transparent'
                            : 'bg-surface text-muted border-soft hover:text-ink'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </section>

                {/* 02 · Estudo de Captura & Custo por Pokébola */}
                <section className="mat-card p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink flex items-center gap-1.5">
                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-chip text-muted">
                        02
                      </span>
                      Captura &amp; Custo/Bola
                    </span>
                    <div className="flex items-center gap-1 bg-chip rounded-full p-0.5">
                      {STAGE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCaptureStage(opt.id)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${
                            captureStage === opt.id
                              ? 'bg-surface text-ink shadow-xs'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['Capture ×2', capShopBoost, setCapShopBoost],
                        ['Twitch ×1,15', capTwitch, setCapTwitch],
                        ['Kick ×1,15', capKick, setCapKick],
                        ['Safari ×1,15', capSafari, setCapSafari]
                      ] as const
                    ).map(([lbl, active, setter]) => (
                      <button
                        key={lbl}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setter((v) => !v)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'btn-cta border-transparent'
                            : 'bg-surface text-muted border-soft hover:text-ink'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="inner-sheet rounded-2xl overflow-hidden divide-y divide-[var(--color-rule)] text-[11px]">
                    <div className="px-3 py-1.5 grid grid-cols-[1.2fr_0.8fr_0.7fr_1fr] text-[10px] text-subtle font-medium">
                      <span>Bola</span>
                      <span className="text-right">Chance</span>
                      <span className="text-right">Média</span>
                      <span className="text-right">Custo/cap</span>
                    </div>
                    {captureRows.map((row) => {
                      const isBestRoi = row.avgGoldCost !== null && row.avgGoldCost === bestGoldCost;
                      return (
                        <div
                          key={row.ballId}
                          className="px-3 py-2 grid grid-cols-[1.2fr_0.8fr_0.7fr_1fr] items-center font-mono-num"
                        >
                          <span className="font-sans font-medium text-ink truncate flex items-center gap-1">
                            {row.name.replace(' Ball', '')}
                            {isBestRoi && (
                              <span
                                className="text-[9px] px-1.5 py-0.2 rounded-full font-medium"
                                style={{
                                  backgroundColor: 'var(--color-sage-soft)',
                                  color: 'var(--color-sage-ink)'
                                }}
                              >
                                ROI
                              </span>
                            )}
                          </span>
                          <span className="text-right text-ink">
                            {row.chancePct.toFixed(2).replace('.', ',')}%
                          </span>
                          <span className="text-right text-muted">{row.avgThrows}×</span>
                          <span className="text-right text-ink">
                            {row.avgGoldCost !== null
                              ? `${row.avgGoldCost.toLocaleString('pt-BR')}g`
                              : '💎'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 03 · Cadernos de Estudo (Wiki) */}
                <section className="space-y-2">
                  <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-subtle">
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cadernos táticos (Wiki oficial)</span>
                  </div>

                  <div className="space-y-2">
                    {STUDY_MODULES.map((mod, idx) => {
                      const isOpen = openModuleId === mod.id;
                      return (
                        <div
                          key={mod.id}
                          className="rounded-2xl bg-wash border border-rule overflow-hidden"
                        >
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => setOpenModuleId(isOpen ? null : mod.id)}
                            className="w-full px-3.5 py-2.5 flex items-start justify-between gap-2 text-left hover-chip transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono-num text-[10px] text-subtle">
                                  0{idx + 1}
                                </span>
                                <span
                                  className="text-[10px] px-1.5 py-0.2 rounded-full font-medium"
                                  style={{
                                    backgroundColor: 'var(--color-lilac)',
                                    color: 'var(--color-lilac-ink)'
                                  }}
                                >
                                  {mod.tag}
                                </span>
                              </div>
                              <div className="text-xs font-medium text-ink leading-snug">
                                {mod.title}
                              </div>
                            </div>
                            {isOpen ? (
                              <ChevronUp
                                className="w-3.5 h-3.5 text-subtle shrink-0 mt-1"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronDown
                                className="w-3.5 h-3.5 text-subtle shrink-0 mt-1"
                                aria-hidden="true"
                              />
                            )}
                          </button>

                          {isOpen && (
                            <div className="px-3.5 py-3 bg-surface border-t border-rule space-y-2">
                              <p className="text-[11px] text-muted leading-relaxed">{mod.summary}</p>
                              <ul className="space-y-1.5 text-[11px] text-ink leading-relaxed">
                                {mod.keyPoints.map((pt, pIdx) => (
                                  <li key={pIdx} className="flex items-start gap-2">
                                    <span
                                      className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                                      style={{ backgroundColor: 'var(--color-poke)' }}
                                      aria-hidden="true"
                                    />
                                    <span>{pt}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}
          </div>
        )}

        {activeTab === 'pokemon' && (
          <PokemonTab
            account={account}
            onInspectManual={onInspectManualPokemon}
            onSelectFromHistory={onInspectManualPokemon}
          />
        )}

        {activeTab === 'auto' && (
          <AutoTab
            account={account}
            onUpdateAutomation={onUpdateAutomation}
            onTriggerManual={onTriggerManualRecovery}
            onTriggerManualBuy={onTriggerManualBuy}
            onResetDeathLoop={onResetDeathLoop}
          />
        )}

        {activeTab === 'lives' && (
          <LivesTab account={account} onOpenLiveChannel={onOpenLiveChannel} />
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
