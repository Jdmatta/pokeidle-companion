import {
  AlertCircle,
  BookOpen,
  Bot,
  Compass,
  Lock,
  Navigation,
  PackageCheck,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  SkipForward,
  Sparkles,
  Square,
  X
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NPC_CATALOG, planRestock } from '../../core/automation/restock-planner';
import {
  generateAccountRoutes,
  getEffectiveActiveLabel,
  getEffectiveActiveTypes
} from '../../core/automation/route-planner';
import {
  AccountAutomationConfig,
  AccountConfig,
  AccountRuntimeState,
  NpcItemCategory,
  PokemonType,
  RestockItemRule,
  ScriptRouteId
} from '../../core/types';
import { formatCountdown } from '../../core/wiki/timers';
import { ALL_TYPES } from '../../core/wiki/types';

interface AutoPageProps {
  account: AccountRuntimeState;
  novatoMedianLevel: number;
  onUpdateAccount: (patch: Partial<AccountConfig>) => void;
  onUpdateAutomation: (patch: Partial<AccountAutomationConfig>) => void;
  onTriggerManual: () => void;
  onTriggerManualBuy: () => void;
  onResetDeathLoop: () => void;
  onStartRoute: (
    routeId: ScriptRouteId,
    options: { autoScaleEnabled: boolean; targetStoneType: PokemonType | null }
  ) => void;
  onStopRoute: () => void;
  onAdvanceRoute: () => void;
  onSelectHuntNow: (huntSlug: string, huntName: string) => void;
  onApplyRoutePreset: (routeId: ScriptRouteId, targetStoneType: PokemonType | null) => void;
  onOpenAccountGame: (accountId: string) => void;
}

function Switch({
  checked,
  onChange,
  label
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="relative w-9 h-5 rounded-full transition-colors duration-150 cursor-pointer shrink-0 flex items-center"
      style={{
        backgroundColor: checked ? 'var(--color-cta-bg)' : 'var(--color-faint)'
      }}
    >
      <span
        className={`block w-3.5 h-3.5 rounded-full transition-transform duration-150 ${
          checked ? 'translate-x-[19px]' : 'translate-x-[3px]'
        }`}
        style={{ backgroundColor: checked ? 'var(--color-cta-ink)' : '#ffffff' }}
      />
    </button>
  );
}

function formatMultiplierBadge(mult: number): { text: string; bg: string; ink: string } {
  if (mult >= 5) {
    return { text: '×5,5', bg: 'var(--color-sage-soft)', ink: 'var(--color-sage-ink)' };
  }
  if (mult >= 2) {
    return { text: '×2,5', bg: 'var(--color-sage-soft)', ink: 'var(--color-sage-ink)' };
  }
  if (mult === 1) {
    return { text: '×1', bg: 'var(--color-chip)', ink: 'var(--color-muted)' };
  }
  return {
    text: `×${mult.toString().replace('.', ',')}`,
    bg: 'var(--color-poke-soft)',
    ink: 'var(--color-poke-ink)'
  };
}

export function AutoPage({
  account,
  novatoMedianLevel,
  onUpdateAccount,
  onUpdateAutomation,
  onTriggerManual,
  onTriggerManualBuy,
  onResetDeathLoop,
  onStartRoute,
  onStopRoute,
  onAdvanceRoute,
  onSelectHuntNow,
  onApplyRoutePreset,
  onOpenAccountGame
}: AutoPageProps) {
  const [subTab, setSubTab] = useState<'routes' | 'recovery'>('routes');
  const [selectedRouteId, setSelectedRouteId] = useState<ScriptRouteId>(
    account.automationRuntime.routeRuntime?.activeRouteId ?? 'xp_rush'
  );
  const [autoScaleEnabled, setAutoScaleEnabled] = useState<boolean>(
    account.automationRuntime.routeRuntime?.autoScaleEnabled ?? true
  );
  const [targetStoneType, setTargetStoneType] = useState<PokemonType>(
    account.automationRuntime.routeRuntime?.targetStoneType ??
      getEffectiveActiveTypes(account)[0] ??
      'FIRE'
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [presetFeedback, setPresetFeedback] = useState<string | null>(null);

  const [itemCategory, setItemCategory] = useState<NpcItemCategory>('potion');
  const [simGoldInput, setSimGoldInput] = useState<number>(50000);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const cfg = account.config.automation;
  const rt = account.automationRuntime;
  const rr = rt.routeRuntime;
  const trainerLevel = Math.max(1, account.telemetry.trainerLevel ?? account.config.manualLevel);
  const activeTypes = getEffectiveActiveTypes(account);
  const activeLabel = getEffectiveActiveLabel(account);
  const effectiveGold = account.telemetry.currentGold ?? simGoldInput;

  const routes = useMemo(
    () =>
      generateAccountRoutes({
        account,
        novatoMedianLevel,
        targetStoneType
      }),
    [account, novatoMedianLevel, targetStoneType]
  );

  const selectedRoute = routes.find((r) => r.id === selectedRouteId) ?? routes[0];

  const previewPlan = planRestock({
    currentGold: effectiveGold,
    inventory: account.telemetry.inventory,
    config: cfg
  });

  const updateItemRule = (itemId: RestockItemRule['itemId'], patch: Partial<RestockItemRule>) => {
    const nextItems = cfg.items.map((item) =>
      item.itemId === itemId ? { ...item, ...patch } : item
    );
    onUpdateAutomation({ items: nextItems });
  };

  const visibleCatalog = NPC_CATALOG.filter((c) => c.category === itemCategory);

  const nextSwitchRemainingMs =
    rr?.running && rr.nextSwitchAt ? Math.max(0, rr.nextSwitchAt - nowMs) : null;

  return (
    <div className="h-full overflow-y-auto bg-canvas px-6 py-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header + Mode Switcher */}
        <section className="pb-4 border-b border-rule flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--color-accent-soft)',
                color: 'var(--color-accent-ink)'
              }}
            >
              <Bot className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-[15px] font-semibold text-ink leading-tight">
                Automação &amp; Rotas Script · {account.config.name}
              </h1>
              <p className="text-[11.5px] text-muted mt-0.5">
                Rotas geradas pelo Agente Especialista (Wiki + Meta Comunidade) adaptadas aos dados
                da sua conta + Script WS.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-wash border border-soft text-[11px]">
              <button
                type="button"
                onClick={() => setSubTab('routes')}
                className={`h-7 px-3 rounded-md font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  subTab === 'routes' ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rotas Script ({routes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('recovery')}
                className={`h-7 px-3 rounded-md font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  subTab === 'recovery' ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Recuperação &amp; NPC</span>
              </button>
            </div>

            <span
              className="h-7 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[11px] font-medium"
              style={
                rt.wsConnected
                  ? { backgroundColor: 'var(--color-sage-soft)', color: 'var(--color-sage-ink)' }
                  : { backgroundColor: 'var(--color-sun-soft)', color: 'var(--color-sun-ink)' }
              }
            >
              <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                {rt.wsConnected
                  ? `WS ativo (${rt.availableHunts.length} hunts)`
                  : 'Aguardando WS'}
              </span>
            </span>

            {!rt.wsConnected && (
              <button
                type="button"
                onClick={() => onOpenAccountGame(account.config.id)}
                className="h-7 px-2.5 rounded-lg bg-wash hover-chip border border-soft text-[11px] text-ink cursor-pointer"
              >
                Abrir conta
              </button>
            )}
          </div>
        </section>

        {/* Death-loop paused banner */}
        {rt.phase === 'paused_loop' && (
          <div
            role="alert"
            className="rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 border text-xs"
            style={{
              backgroundColor: 'var(--color-poke-soft)',
              borderColor: 'var(--color-poke)',
              color: 'var(--color-poke-ink)'
            }}
          >
            <div className="flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Automação pausada: mais de {cfg.maxDeathsIn5Min} mortes em 5 min (proteção contra
                perda de 10% XP em loop).
              </span>
            </div>
            <button
              type="button"
              onClick={onResetDeathLoop}
              className="h-7 px-3 rounded-lg btn-cta text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Rearmar proteção
            </button>
          </div>
        )}

        {/* Active Script Route Live Banner */}
        {rr?.running && (
          <div
            className="rounded-xl px-4 py-3 border flex flex-wrap items-center justify-between gap-3 text-xs"
            style={{
              backgroundColor: 'var(--color-accent-soft)',
              borderColor: 'var(--color-accent)'
            }}
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                <span className="font-semibold text-ink">
                  Rota em execução: {rr.activeRouteName}
                </span>
                {rr.currentStepHuntName && (
                  <span className="px-2 py-0.5 rounded bg-surface/80 font-mono-num text-[11px] text-ink">
                    {rr.currentStepLabel}: {rr.currentStepHuntName}
                  </span>
                )}
                {nextSwitchRemainingMs !== null && (
                  <span className="font-mono-num text-[11px] text-muted">
                    Próxima troca em {formatCountdown(nextSwitchRemainingMs)}
                  </span>
                )}
              </div>
              {rr.pausedReason && (
                <div className="text-[11px]" style={{ color: 'var(--color-sun-ink)' }}>
                  {rr.pausedReason}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onAdvanceRoute}
                className="h-7 px-2.5 rounded-lg bg-surface hover-chip border border-soft text-[11px] font-medium text-ink inline-flex items-center gap-1 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Próxima etapa</span>
              </button>
              <button
                type="button"
                onClick={onStopRoute}
                className="h-7 px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-poke)',
                  color: '#ffffff'
                }}
              >
                <Square className="w-3 h-3" aria-hidden="true" />
                <span>Parar rota</span>
              </button>
            </div>
          </div>
        )}

        {subTab === 'routes' ? (
          /* ================= TAB 1: SCRIPT ROUTES (AGENT) ================= */
          <div className="space-y-4">
            {/* Live Account Context Strip driving route calculations */}
            <section className="mat-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[11.5px]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles
                    className="w-3.5 h-3.5"
                    style={{ color: 'var(--color-accent-ink)' }}
                    aria-hidden="true"
                  />
                  <span className="text-subtle">Base da conta:</span>
                  <strong className="font-mono-num text-ink">Nv {trainerLevel}</strong>
                </span>
                <span className="text-subtle">·</span>
                <span className="text-ink font-medium">{activeLabel}</span>
                {account.telemetry.seasonalDayName && (
                  <>
                    <span className="text-subtle">·</span>
                    <span
                      className="px-2 py-0.5 rounded text-[10.5px] font-medium"
                      style={{
                        backgroundColor: 'var(--color-sun-soft)',
                        color: 'var(--color-sun-ink)'
                      }}
                    >
                      Sazonal: {account.telemetry.seasonalDayName}
                    </span>
                  </>
                )}
                {trainerLevel < novatoMedianLevel && (
                  <>
                    <span className="text-subtle">·</span>
                    <span
                      className="px-2 py-0.5 rounded text-[10.5px] font-medium"
                      style={{
                        backgroundColor: 'var(--color-sage-soft)',
                        color: 'var(--color-sage-ink)'
                      }}
                    >
                      Shield Novato ativo
                    </span>
                  </>
                )}
              </div>

              {/* Quick active Pokémon primary type override (updates routes immediately) */}
              <div className="flex items-center gap-2">
                <label htmlFor="route-active-type" className="text-[11px] text-subtle">
                  Tipo do ativo:
                </label>
                <select
                  id="route-active-type"
                  value={activeTypes[0] ?? 'FIRE'}
                  onChange={(e) => {
                    const nextPrimary = e.target.value as PokemonType;
                    const second = activeTypes[1] && activeTypes[1] !== nextPrimary ? [activeTypes[1]] : [];
                    onUpdateAccount({ activePokemonTypes: [nextPrimary, ...second] });
                  }}
                  className="h-7 rounded-md bg-surface border border-soft px-2 text-[11px] text-ink cursor-pointer"
                >
                  {ALL_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.labelPt} ({t.id})
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* 2-Column Routes Studio */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1.15fr] gap-6 items-start">
              {/* Left Column: 7 Personalized Route Cards */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between text-[11.5px] text-subtle px-0.5">
                  <span className="font-medium text-ink">
                    Rotas Script geradas para sua conta
                  </span>
                  <span>Ordenadas por encaixe atual</span>
                </div>

                <div className="space-y-2">
                  {routes.map((route) => {
                    const isSelected = selectedRoute?.id === route.id;
                    const isRunningThis = rr?.running && rr.activeRouteId === route.id;
                    const firstStep = route.steps[0];
                    const multBadge = firstStep
                      ? formatMultiplierBadge(firstStep.offenseMultiplier)
                      : null;

                    return (
                      <div
                        key={route.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedRouteId(route.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedRouteId(route.id);
                          }
                        }}
                        className={`rounded-xl p-3.5 border transition-colors cursor-pointer space-y-2 ${
                          isSelected
                            ? 'bg-wash border-[var(--color-accent)]'
                            : 'bg-surface border-rule hover:bg-wash/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isRunningThis && (
                                <span
                                  className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              {!route.unlocked && (
                                <Lock className="w-3.5 h-3.5 text-subtle shrink-0" aria-hidden="true" />
                              )}
                              <span className="text-[12.5px] font-semibold text-ink">
                                {route.name}
                              </span>
                              <span
                                className="px-1.5 py-0.2 rounded text-[10px] font-medium"
                                style={
                                  !route.unlocked
                                    ? { backgroundColor: 'var(--color-chip)', color: 'var(--color-subtle)' }
                                    : route.badge === 'Recomendada' || route.badge === 'Completa'
                                      ? {
                                          backgroundColor: 'var(--color-accent-soft)',
                                          color: 'var(--color-accent-ink)'
                                        }
                                      : { backgroundColor: 'var(--color-chip)', color: 'var(--color-muted)' }
                                }
                              >
                                {route.badge}
                              </span>
                            </div>
                            <p className="text-[11px] text-muted mt-0.5 leading-snug">
                              {route.tagline}
                            </p>
                          </div>

                          <span className="font-mono-num text-[10.5px] text-subtle shrink-0">
                            {route.steps.length} {route.steps.length === 1 ? 'etapa' : 'etapas'}
                          </span>
                        </div>

                        {firstStep && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-rule text-[11px]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-subtle">Alvo:</span>
                              <span className="font-medium text-ink truncate">
                                {firstStep.huntName}
                              </span>
                              <span className="font-mono-num text-subtle">
                                Nv {firstStep.huntLevel}
                              </span>
                            </div>
                            {multBadge && (
                              <span
                                className="px-1.5 py-0.2 rounded font-mono-num text-[10.5px] font-semibold"
                                style={{ backgroundColor: multBadge.bg, color: multBadge.ink }}
                              >
                                {multBadge.text}
                              </span>
                            )}
                          </div>
                        )}

                        {route.id === 'stone_farm' && isSelected && (
                          <div
                            className="pt-1.5 flex items-center justify-between gap-2 text-[11px]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <label htmlFor="route-stone-type" className="text-subtle">
                              Escolher tipo da pedra:
                            </label>
                            <select
                              id="route-stone-type"
                              value={targetStoneType}
                              onChange={(e) => setTargetStoneType(e.target.value as PokemonType)}
                              className="h-7 rounded-md bg-surface border border-soft px-2 text-[11px] text-ink cursor-pointer"
                            >
                              {ALL_TYPES.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.labelPt}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Right Column: Selected Route Blueprint + Execution + Live Log */}
              {selectedRoute && (
                <aside className="space-y-4">
                  <section className="mat-card p-4 space-y-3.5 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[13.5px] font-semibold text-ink">
                          {selectedRoute.name}
                        </h2>
                        <span className="font-mono-num text-[10.5px] text-subtle">
                          {selectedRoute.usingLiveCatalog ? 'Catálogo WS real' : 'Prévia Wiki'}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-muted leading-relaxed">
                        {selectedRoute.summary}
                      </p>
                    </div>

                    {/* Warnings / Lock notice */}
                    {selectedRoute.warnings.length > 0 && (
                      <div
                        className="rounded-lg px-3 py-2 text-[11px] space-y-1 border"
                        style={{
                          backgroundColor: 'var(--color-sun-soft)',
                          borderColor: 'var(--color-sun)',
                          color: 'var(--color-sun-ink)'
                        }}
                      >
                        {selectedRoute.warnings.map((w, idx) => (
                          <div key={idx}>{w}</div>
                        ))}
                      </div>
                    )}

                    {/* Auto-scale switch + Primary CTA */}
                    <div className="inner-sheet rounded-xl p-3 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[11.5px] font-medium text-ink">
                            Auto-escalar hunt ao subir de nível
                          </div>
                          <div className="text-[10.5px] text-subtle">
                            Sobe automaticamente para a próxima hunt melhor liberada (espera ≥ 60s).
                          </div>
                        </div>
                        <Switch
                          checked={autoScaleEnabled}
                          onChange={setAutoScaleEnabled}
                          label="Ativar auto-escala ao subir de nível"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-rule">
                        {rr?.running && rr.activeRouteId === selectedRoute.id ? (
                          <button
                            type="button"
                            onClick={onStopRoute}
                            className="flex-1 h-9 rounded-lg text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            style={{ backgroundColor: 'var(--color-poke)', color: '#ffffff' }}
                          >
                            <Square className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Parar Rota Script</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!selectedRoute.unlocked}
                            onClick={() =>
                              onStartRoute(selectedRoute.id, {
                                autoScaleEnabled,
                                targetStoneType:
                                  selectedRoute.id === 'stone_farm' ? targetStoneType : null
                              })
                            }
                            className="flex-1 h-9 rounded-lg btn-cta text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {selectedRoute.unlocked
                                ? 'Iniciar Rota Script (WS)'
                                : 'Rota bloqueada (Nv 150)'}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            onApplyRoutePreset(
                              selectedRoute.id,
                              selectedRoute.id === 'stone_farm' ? targetStoneType : null
                            );
                            setPresetFeedback('Kit de suprimentos aplicado (limites de Gold mantidos)');
                            setTimeout(() => setPresetFeedback(null), 2600);
                          }}
                          title="Configura poções, revives e pokébolas recomendadas para esta rota mantendo seus tetos de Gold"
                          className="h-9 px-3 rounded-lg bg-wash hover-chip border border-soft text-[11.5px] font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <PackageCheck className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                          <span>Aplicar kit NPC</span>
                        </button>
                      </div>

                      {presetFeedback && (
                        <div
                          className="text-[11px] font-medium"
                          style={{ color: 'var(--color-sage-ink)' }}
                        >
                          {presetFeedback}
                        </div>
                      )}
                    </div>

                    {/* Step-by-step Script Route Timeline */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-medium text-subtle">
                        Etapas do Script (clique em &quot;Ir agora&quot; para pular direto via WS)
                      </div>

                      <div className="inner-sheet rounded-xl divide-y divide-[var(--color-rule)]">
                        {selectedRoute.steps.map((step, idx) => {
                          const mb = formatMultiplierBadge(step.offenseMultiplier);
                          const isCurrentRunningStep =
                            rr?.running &&
                            rr.activeRouteId === selectedRoute.id &&
                            rr.currentStepIndex === idx;

                          return (
                            <div
                              key={step.id}
                              className="px-3 py-2.5 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono-num text-[10px] px-1.5 py-0.2 rounded bg-chip text-muted">
                                    0{idx + 1}
                                  </span>
                                  <span className="text-[12px] font-medium text-ink truncate">
                                    {step.huntName}
                                  </span>
                                  <span className="font-mono-num text-[10.5px] text-subtle">
                                    Nv {step.huntLevel}
                                  </span>
                                  <span
                                    className="px-1.5 py-0.2 rounded font-mono-num text-[10px] font-semibold"
                                    style={{ backgroundColor: mb.bg, color: mb.ink }}
                                  >
                                    {mb.text}
                                  </span>
                                  {isCurrentRunningStep && (
                                    <span
                                      className="px-1.5 py-0.2 rounded text-[10px] font-medium"
                                      style={{
                                        backgroundColor: 'var(--color-accent-soft)',
                                        color: 'var(--color-accent-ink)'
                                      }}
                                    >
                                      Atual
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10.5px] text-subtle">
                                  {step.label} · {step.durationMin} min · {step.reason}
                                  {step.autoScaleToLevel ? ' · auto-escala' : ''}
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={!selectedRoute.unlocked || rt.phase !== 'idle'}
                                onClick={() => onSelectHuntNow(step.huntSlug, step.huntName)}
                                title={`Ir direto para ${step.huntName} via Script WS`}
                                className="h-7 px-2.5 rounded-lg bg-wash hover-chip border border-soft text-[11px] font-medium text-ink inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-45"
                              >
                                <Navigation className="w-3 h-3 text-muted" aria-hidden="true" />
                                <span>Ir agora</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Specialist Rationale + Sources */}
                    <div className="space-y-2 pt-1">
                      <div className="text-[11px] font-medium text-subtle">
                        Raciocínio do Agente Especialista
                      </div>
                      <ul className="space-y-1.5 text-[11.5px] text-muted leading-relaxed">
                        {selectedRoute.rationale.map((line, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span
                              className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                              style={{ backgroundColor: 'var(--color-accent)' }}
                              aria-hidden="true"
                            />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {selectedRoute.sources.map((src) => (
                          <span
                            key={src}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface border border-soft text-[10px] text-subtle"
                          >
                            <BookOpen className="w-2.5 h-2.5" aria-hidden="true" />
                            {src}
                          </span>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* Compact Live Log */}
                  {rt.logs.length > 0 && (
                    <section className="mat-card p-4 space-y-2">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <h3 className="font-semibold text-ink">Log em tempo real</h3>
                        <span className="font-mono-num text-subtle">
                          {rr?.switchesCount ?? 0} trocas · {rt.recoveriesCount} curas
                        </span>
                      </div>
                      <div className="inner-sheet rounded-xl divide-y divide-[var(--color-rule)] max-h-44 overflow-y-auto">
                        {rt.logs.slice(0, 8).map((entry) => (
                          <div
                            key={entry.id}
                            className="px-3 py-2 text-[11px] flex items-start justify-between gap-2"
                          >
                            <span
                              style={{
                                color:
                                  entry.level === 'error'
                                    ? 'var(--color-poke)'
                                    : entry.level === 'action'
                                      ? 'var(--color-ink)'
                                      : 'var(--color-muted)'
                              }}
                            >
                              {entry.message}
                            </span>
                            <span className="font-mono-num text-[10px] text-subtle shrink-0">
                              {new Date(entry.timestamp).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit'
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </aside>
              )}
            </div>
          </div>
        ) : (
          /* ================= TAB 2: DEATH RECOVERY & NPC RESTOCK ================= */
          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
            {/* Left Column: Switches, Hunt, Gold Protection, Item Catalog */}
            <div className="space-y-4">
              <section className="mat-card p-4 space-y-3">
                <div className="inner-sheet rounded-xl px-3.5 divide-y divide-[var(--color-rule)]">
                  <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-[12.5px] font-medium text-ink">
                        Recuperar ao morrer na hunt
                      </div>
                      <div className="text-[11px] text-muted">
                        Cura na Enfermeira Joy e volta para a hunt da rota ou última detectada.
                      </div>
                    </div>
                    <Switch
                      checked={cfg.autoRecoverEnabled}
                      onChange={(v) => onUpdateAutomation({ autoRecoverEnabled: v })}
                      label="Ativar recuperação automática ao morrer"
                    />
                  </div>

                  <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-[12.5px] font-medium text-ink">
                        Comprar itens no Market NPC
                      </div>
                      <div className="text-[11px] text-muted">
                        Compra direto via Script WS respeitando seu teto de Gold.
                      </div>
                    </div>
                    <Switch
                      checked={cfg.autoBuyEnabled}
                      onChange={(v) => onUpdateAutomation({ autoBuyEnabled: v })}
                      label="Ativar compra automática no Market NPC"
                    />
                  </div>

                  <div className="py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="auto-page-hunt" className="text-[11.5px] text-subtle">
                        Hunt fixa (opcional — sobrescreve a rota)
                      </label>
                      {rt.lastKnownHunt && (
                        <span className="text-[11px] text-muted">
                          Detectada:{' '}
                          <strong className="text-ink font-medium">{rt.lastKnownHunt}</strong>
                        </span>
                      )}
                    </div>
                    <div className="relative flex items-center">
                      <input
                        id="auto-page-hunt"
                        list="auto-page-hunts-list"
                        placeholder={
                          rt.lastKnownHunt
                            ? `Automática (${rt.lastKnownHunt})`
                            : 'Automática (ou escolha/digite uma hunt)'
                        }
                        value={cfg.pinnedHuntName}
                        onChange={(e) => onUpdateAutomation({ pinnedHuntName: e.target.value })}
                        className="w-full h-8 rounded-lg bg-wash border border-soft pl-3 pr-8 text-[12px] text-ink focus:outline-none focus:border-[var(--color-accent)]"
                      />
                      {cfg.pinnedHuntName && (
                        <button
                          type="button"
                          onClick={() => onUpdateAutomation({ pinnedHuntName: '' })}
                          aria-label="Limpar hunt fixa"
                          className="absolute right-2 text-subtle hover:text-ink cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    {rt.availableHunts.length > 0 && (
                      <datalist id="auto-page-hunts-list">
                        {rt.availableHunts.map((h) => (
                          <option key={h.slug} value={h.nome}>
                            {`Nv ${h.nivel} (${h.slug})`}
                          </option>
                        ))}
                      </datalist>
                    )}
                  </div>
                </div>
              </section>

              {/* Gold Budget Protection */}
              <section className="mat-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                    Proteção de Gold &amp; Anti-Loop
                  </h2>
                  <span className="font-mono-num text-[11.5px] text-ink font-medium">
                    {account.telemetry.currentGold !== null
                      ? `Bolsa: ${account.telemetry.currentGold.toLocaleString('pt-BR')} Coins`
                      : 'Lendo bolsa...'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11.5px]">
                  <div className="inner-sheet rounded-xl p-3 space-y-1">
                    <label htmlFor="auto-page-max-spend" className="text-subtle block text-[11px]">
                      Gold máx. p/ gastar
                    </label>
                    <input
                      id="auto-page-max-spend"
                      type="number"
                      min={0}
                      step={1000}
                      value={cfg.maxGoldToSpend}
                      onChange={(e) =>
                        onUpdateAutomation({
                          maxGoldToSpend: Math.max(0, Number(e.target.value) || 0)
                        })
                      }
                      className="w-full h-8 rounded-lg bg-wash border border-soft px-2.5 text-ink font-mono-num font-medium"
                    />
                  </div>

                  <div className="inner-sheet rounded-xl p-3 space-y-1">
                    <label htmlFor="auto-page-min-keep" className="text-subtle block text-[11px]">
                      Gold mín. na bolsa
                    </label>
                    <input
                      id="auto-page-min-keep"
                      type="number"
                      min={0}
                      step={1000}
                      value={cfg.minGoldToKeep}
                      onChange={(e) =>
                        onUpdateAutomation({
                          minGoldToKeep: Math.max(0, Number(e.target.value) || 0)
                        })
                      }
                      className="w-full h-8 rounded-lg bg-wash border border-soft px-2.5 text-ink font-mono-num font-medium"
                    />
                  </div>

                  <div className="inner-sheet rounded-xl p-3 space-y-1">
                    <label htmlFor="auto-page-max-deaths" className="text-subtle block text-[11px]">
                      Pausar após mortes (5m)
                    </label>
                    <input
                      id="auto-page-max-deaths"
                      type="number"
                      min={1}
                      max={20}
                      value={cfg.maxDeathsIn5Min}
                      onChange={(e) =>
                        onUpdateAutomation({
                          maxDeathsIn5Min: Math.max(1, Math.min(20, Number(e.target.value) || 3))
                        })
                      }
                      className="w-full h-8 rounded-lg bg-wash border border-soft px-2.5 text-ink font-mono-num font-medium"
                    />
                  </div>
                </div>
              </section>

              {/* NPC Items Table */}
              <section className="mat-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-subtle" aria-hidden="true" />
                    Lista de compras NPC (ordem de prioridade)
                  </h2>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-surface border border-soft text-[11px]">
                    {(
                      [
                        ['potion', 'Poções'],
                        ['revive', 'Revives'],
                        ['ball', 'Bolas']
                      ] as const
                    ).map(([cat, lbl]) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setItemCategory(cat)}
                        className={`h-6 px-2.5 rounded-md font-medium cursor-pointer transition-colors ${
                          itemCategory === cat ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="inner-sheet rounded-xl divide-y divide-[var(--color-rule)]">
                  {visibleCatalog.map((item) => {
                    const rule = cfg.items.find((r) => r.itemId === item.id) ?? {
                      itemId: item.id,
                      enabled: false,
                      minStock: 10,
                      targetStock: 30
                    };
                    const invQty = account.telemetry.inventory[item.id];

                    return (
                      <div
                        key={item.id}
                        className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[12px]">
                            <span className="font-medium text-ink">{item.name}</span>
                            <span className="font-mono-num text-[11px] text-subtle">
                              {item.price.toLocaleString('pt-BR')}g
                            </span>
                            {invQty !== undefined && (
                              <span className="px-1.5 py-0.2 rounded bg-chip font-mono-num text-[10px] text-muted">
                                Mochila: {invQty.toLocaleString('pt-BR')}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-subtle">{item.effect}</div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          {rule.enabled && (
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <label className="flex items-center gap-1 rounded-md bg-wash border border-soft px-2 py-1 text-subtle">
                                <span>Se ≤</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={9999}
                                  value={rule.minStock}
                                  onChange={(e) =>
                                    updateItemRule(item.id, {
                                      minStock: Math.max(0, Number(e.target.value) || 0)
                                    })
                                  }
                                  className="w-11 bg-transparent text-right font-mono-num text-ink focus:outline-none"
                                />
                              </label>
                              <label className="flex items-center gap-1 rounded-md bg-wash border border-soft px-2 py-1 text-subtle">
                                <span>Alvo</span>
                                <input
                                  type="number"
                                  min={1}
                                  max={9999}
                                  value={rule.targetStock}
                                  onChange={(e) =>
                                    updateItemRule(item.id, {
                                      targetStock: Math.max(
                                        1,
                                        Math.min(9999, Number(e.target.value) || 1)
                                      )
                                    })
                                  }
                                  className="w-11 bg-transparent text-right font-mono-num text-ink focus:outline-none"
                                />
                              </label>
                            </div>
                          )}

                          <Switch
                            checked={rule.enabled}
                            onChange={(v) => updateItemRule(item.id, { enabled: v })}
                            label={`Ativar compra de ${item.name}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Right Column: Dry-run Preview + Triggers + Account Automation Log */}
            <aside className="space-y-4">
              <section className="mat-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[12.5px] font-semibold text-ink">Simulação do ciclo</h2>
                  {account.telemetry.currentGold === null && (
                    <label className="flex items-center gap-1.5 text-[11px] text-subtle">
                      <span>Gold teste:</span>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={simGoldInput}
                        onChange={(e) => setSimGoldInput(Math.max(0, Number(e.target.value) || 0))}
                        className="w-20 h-6 rounded-md bg-surface border border-soft px-2 font-mono-num text-ink text-right"
                      />
                    </label>
                  )}
                </div>

                <div className="inner-sheet rounded-xl p-3 space-y-2 text-[11.5px]">
                  <div className="flex justify-between">
                    <span className="text-subtle">Orçamento livre p/ ciclo</span>
                    <span className="font-mono-num font-medium text-ink">
                      {previewPlan.effectiveBudget.toLocaleString('pt-BR')} Coins
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-subtle">Gasto previsto agora</span>
                    <span
                      className="font-mono-num font-medium"
                      style={{ color: 'var(--color-poke)' }}
                    >
                      {previewPlan.totalCost.toLocaleString('pt-BR')} Coins
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-subtle">Saldo garantido após compra</span>
                    <span
                      className="font-mono-num font-medium"
                      style={{ color: 'var(--color-sage-ink)' }}
                    >
                      {previewPlan.projectedRemainingGold.toLocaleString('pt-BR')} Coins
                    </span>
                  </div>

                  {previewPlan.orders.length > 0 && (
                    <div className="pt-2 border-t border-rule text-[11px] text-muted space-y-1">
                      {previewPlan.orders.map((o) => (
                        <div key={o.itemId} className="flex justify-between">
                          <span>
                            {o.quantity}× {o.name}
                          </span>
                          <span className="font-mono-num">
                            {o.totalCost.toLocaleString('pt-BR')}g
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={onTriggerManualBuy}
                    disabled={rt.phase !== 'idle'}
                    className="w-full h-9 rounded-lg btn-cta text-[12px] font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {rt.phase === 'buying'
                        ? 'Comprando via Script...'
                        : 'Comprar itens agora (Script)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onTriggerManual}
                    disabled={rt.phase !== 'idle'}
                    className="w-full h-8 rounded-lg bg-surface hover-chip border border-soft text-[11.5px] font-medium text-ink flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {rt.phase === 'idle'
                        ? 'Executar cura + compra + volta agora'
                        : 'Executando ciclo...'}
                    </span>
                  </button>
                </div>
              </section>

              <section className="mat-card p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[11.5px]">
                  <h2 className="font-semibold text-ink">
                    Log da conta ({rt.recoveriesCount} ciclos)
                  </h2>
                  <span className="font-mono-num text-subtle">
                    Gasto: {rt.goldSpentSession.toLocaleString('pt-BR')}g
                  </span>
                </div>

                {rt.logs.length === 0 ? (
                  <div className="inner-sheet rounded-xl p-4 text-center text-[11.5px] text-subtle">
                    Nenhum ciclo executado ainda nesta sessão.
                  </div>
                ) : (
                  <div className="inner-sheet rounded-xl divide-y divide-[var(--color-rule)] max-h-80 overflow-y-auto">
                    {rt.logs.map((entry) => (
                      <div
                        key={entry.id}
                        className="px-3 py-2 text-[11.5px] flex items-start justify-between gap-2"
                      >
                        <span
                          className="leading-snug"
                          style={{
                            color:
                              entry.level === 'error'
                                ? 'var(--color-poke)'
                                : entry.level === 'action'
                                  ? 'var(--color-ink)'
                                  : 'var(--color-muted)'
                          }}
                        >
                          {entry.message}
                        </span>
                        <span className="font-mono-num text-[10px] text-subtle shrink-0">
                          {new Date(entry.timestamp).toLocaleTimeString('pt-BR', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit'
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
