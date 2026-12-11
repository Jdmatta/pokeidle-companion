import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  GraduationCap,
  MessageSquareText
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AccountConfig,
  AccountRuntimeState,
  CoachAiConfig,
  CoachChatMessage
} from '../../core/types';
import { calculateCaptureTable, EvolutionStage } from '../../core/wiki/capture';
import { generateLiveCoach } from '../../core/wiki/coach';
import { STUDY_MODULES } from '../../core/wiki/study-guide';
import { formatCountdown } from '../../core/wiki/timers';
import { combineXpMultipliers } from '../../core/wiki/xp';
import { CoachChatTab } from './CoachChatTab';
import { PokeOrb } from './PokeOrb';

interface CoachPageProps {
  account: AccountRuntimeState;
  aiConfig: CoachAiConfig;
  novatoMedianLevel: number;
  messages: CoachChatMessage[];
  onMessagesChange: (next: CoachChatMessage[]) => void;
  onAskCoach: (
    question: string,
    history: CoachChatMessage[]
  ) => Promise<{ content: string; sources: string[]; engineLabel: string }>;
  onUpdateAccount: (patch: Partial<AccountConfig>) => void;
  onOpenSettings: () => void;
  onCopyText: (text: string) => void;
}

const STAGE_OPTIONS: ReadonlyArray<{ id: EvolutionStage; label: string }> = [
  { id: 'stage1_of_3', label: '1ª de 3' },
  { id: 'middle_or_1_of_2', label: 'Meio / 2' },
  { id: 'final_or_single', label: 'Final' }
];

export function CoachPage({
  account,
  aiConfig,
  novatoMedianLevel,
  messages,
  onMessagesChange,
  onAskCoach,
  onUpdateAccount,
  onOpenSettings,
  onCopyText
}: CoachPageProps) {
  const [now, setNow] = useState(() => new Date());
  const [copied, setCopied] = useState(false);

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

  return (
    <div className="h-full bg-canvas overflow-hidden grid grid-cols-1 lg:grid-cols-[1.2fr_1fr]">
      {/* Left Column: Full-height AI Agent Chat */}
      <section className="h-full min-h-0 flex flex-col border-r border-rule px-5 py-4">
        <div className="flex items-center gap-2 mb-3 shrink-0">
          <span
            className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--color-accent-soft)',
              color: 'var(--color-accent-ink)'
            }}
          >
            <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <h1 className="text-[13.5px] font-semibold text-ink">
            Coach IA · {account.config.name}
          </h1>
        </div>

        <div className="flex-1 min-h-0">
          <CoachChatTab
            account={account}
            aiConfig={aiConfig}
            messages={messages}
            onMessagesChange={onMessagesChange}
            onAskCoach={onAskCoach}
            onOpenSettings={onOpenSettings}
            fullHeight
          />
        </div>
      </section>

      {/* Right Column: Live Coach Status + Calculators + Wiki Study Modules */}
      <aside className="h-full overflow-y-auto px-5 py-4 space-y-4 text-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-semibold text-ink inline-flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-subtle" aria-hidden="true" />
            Painel Tático &amp; Estudos
          </h2>
          <button
            type="button"
            onClick={handleCopyShare}
            className="h-7 px-2.5 rounded-lg bg-wash hover-chip border border-soft text-[11px] font-medium text-ink inline-flex items-center gap-1 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" />
            ) : (
              <Copy className="w-3 h-3 text-muted" aria-hidden="true" />
            )}
            <span>{copied ? 'Copiado' : 'Copiar status'}</span>
          </button>
        </div>

        {/* Live Primary Action + Trainer Quick Sheet */}
        <section className="mat-card p-3.5 space-y-3">
          <div className="flex items-start gap-2.5">
            <PokeOrb size="sm" tone={buddyTone} className="mt-0.5 shrink-0" />
            <div className="min-w-0 space-y-0.5">
              <div className="text-[12.5px] font-medium text-ink leading-snug">
                {coach.primaryAction.title}
              </div>
              <p className="text-[11.5px] text-muted leading-relaxed">
                {coach.primaryAction.detail}
              </p>
            </div>
          </div>

          <div className="inner-sheet rounded-xl px-3 py-1 divide-y divide-[var(--color-rule)]">
            <div className="py-2 flex items-center justify-between gap-2">
              <label htmlFor="coach-page-lvl" className="text-[11.5px] text-subtle">
                Treinador
              </label>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center rounded-md bg-wash border border-soft px-2 py-0.5">
                  <span className="font-mono-num text-[10.5px] text-subtle mr-1">Nv</span>
                  <input
                    id="coach-page-lvl"
                    type="number"
                    min={1}
                    value={trainerLevel}
                    onChange={(e) =>
                      onUpdateAccount({
                        manualLevel: Math.max(1, Number(e.target.value) || 1)
                      })
                    }
                    className="w-14 bg-transparent font-mono-num text-[11.5px] font-medium text-ink focus:outline-none text-right"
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
                  className={`h-6 inline-flex items-center gap-1 px-2 rounded-md text-[10.5px] font-medium cursor-pointer ${
                    account.config.hasVip ? '' : 'bg-chip text-muted hover:text-ink'
                  }`}
                >
                  <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                  <span>{account.config.hasVip ? 'VIP +50%' : 'Free'}</span>
                </button>
              </div>
            </div>

            {coach.nextMilestone && (
              <div className="py-2 space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
                  <span className="text-subtle">Próximo marco</span>
                  <span className="font-medium text-ink">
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
                      backgroundColor: 'var(--color-accent)'
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10.5px] font-mono-num text-subtle">
                  <span>Falta {coach.nextMilestone.xpRemaining.toLocaleString('pt-BR')} XP</span>
                  <span className="text-ink">
                    {coach.nextMilestone.etaHours !== null
                      ? `~${coach.nextMilestone.etaHours.toFixed(1)}h`
                      : `${coach.nextMilestone.progressPct}%`}
                  </span>
                </div>
              </div>
            )}

            <div className="py-2 flex items-center justify-between gap-2 text-[11.5px]">
              <span className="text-subtle truncate">{coach.nextReset.label}</span>
              <span
                className="font-mono-num font-medium shrink-0"
                style={{ color: 'var(--color-accent-ink)' }}
              >
                {formatCountdown(coach.nextReset.remainingMs)}
              </span>
            </div>
          </div>
        </section>

        {/* XP Multiplier Lab */}
        <section className="mat-card p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-ink">Laboratório de XP (multiplicativo)</span>
            <span
              className="font-mono-num text-[12.5px] font-semibold px-2 py-0.5 rounded-md"
              style={{
                backgroundColor: 'var(--color-accent-soft)',
                color: 'var(--color-accent-ink)'
              }}
            >
              ×
              {totalXpMultiplier >= 100
                ? Math.round(totalXpMultiplier).toLocaleString('pt-BR')
                : totalXpMultiplier.toFixed(2).replace('.', ',')}
            </span>
          </div>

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
                className={`h-6 px-2.5 rounded-md text-[10.5px] font-medium border transition-colors cursor-pointer ${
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

        {/* Capture ROI Study */}
        <section className="mat-card p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-ink">Captura &amp; Custo por Pokébola</span>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-surface border border-soft">
              {STAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCaptureStage(opt.id)}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                    captureStage === opt.id ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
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
                className={`h-6 px-2 rounded-md text-[10px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'btn-cta border-transparent'
                    : 'bg-surface text-muted border-soft hover:text-ink'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="inner-sheet rounded-xl overflow-hidden divide-y divide-[var(--color-rule)] text-[11px]">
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
                  className="px-3 py-1.5 grid grid-cols-[1.2fr_0.8fr_0.7fr_1fr] items-center font-mono-num"
                >
                  <span className="font-sans font-medium text-ink truncate flex items-center gap-1">
                    {row.name.replace(' Ball', '')}
                    {isBestRoi && (
                      <span
                        className="text-[9px] px-1.5 py-0.2 rounded font-medium"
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

        {/* Wiki Tactical Modules */}
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-subtle">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cadernos táticos (Wiki oficial)</span>
          </div>

          <div className="space-y-1.5">
            {STUDY_MODULES.map((mod, idx) => {
              const isOpen = openModuleId === mod.id;
              return (
                <div
                  key={mod.id}
                  className="rounded-xl bg-wash border border-rule overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenModuleId(isOpen ? null : mod.id)}
                    className="w-full px-3.5 py-2.5 flex items-start justify-between gap-2 text-left hover-chip transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-num text-[10px] text-subtle">0{idx + 1}</span>
                        <span
                          className="text-[10px] px-1.5 py-0.2 rounded font-medium"
                          style={{
                            backgroundColor: 'var(--color-accent-soft)',
                            color: 'var(--color-accent-ink)'
                          }}
                        >
                          {mod.tag}
                        </span>
                      </div>
                      <div className="text-[12px] font-medium text-ink leading-snug">
                        {mod.title}
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-3.5 h-3.5 text-subtle shrink-0 mt-1" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-subtle shrink-0 mt-1" aria-hidden="true" />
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
                              style={{ backgroundColor: 'var(--color-accent)' }}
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
      </aside>
    </div>
  );
}
