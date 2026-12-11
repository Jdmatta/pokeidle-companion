import {
  AlertCircle,
  Bot,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  X
} from 'lucide-react';
import { useState } from 'react';
import { NPC_CATALOG, planRestock } from '../../core/automation/restock-planner';
import {
  AccountAutomationConfig,
  AccountRuntimeState,
  NpcItemCategory,
  RestockItemRule
} from '../../core/types';

interface AutoPageProps {
  account: AccountRuntimeState;
  onUpdateAutomation: (patch: Partial<AccountAutomationConfig>) => void;
  onTriggerManual: () => void;
  onTriggerManualBuy: () => void;
  onResetDeathLoop: () => void;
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

export function AutoPage({
  account,
  onUpdateAutomation,
  onTriggerManual,
  onTriggerManualBuy,
  onResetDeathLoop,
  onOpenAccountGame
}: AutoPageProps) {
  const [itemCategory, setItemCategory] = useState<NpcItemCategory>('potion');
  const [simGoldInput, setSimGoldInput] = useState<number>(50000);

  const cfg = account.config.automation;
  const rt = account.automationRuntime;
  const effectiveGold = account.telemetry.currentGold ?? simGoldInput;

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
              <Bot className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-[15px] font-semibold text-ink leading-tight">
                Automação · {account.config.name}
              </h1>
              <p className="text-[11.5px] text-muted mt-0.5">
                Cura na Enfermeira Joy, compra direta no Market NPC e retorno à hunt via Script WebSocket.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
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
                  ? `Script WS ativo (${rt.availableHunts.length} hunts)`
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

        {/* 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
          {/* Left Column: Switches, Hunt, Gold Protection, Item Catalog */}
          <div className="space-y-4">
            {/* Master switches & Hunt */}
            <section className="mat-card p-4 space-y-3">
              <div className="inner-sheet rounded-xl px-3.5 divide-y divide-[var(--color-rule)]">
                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[12.5px] font-medium text-ink">
                      Recuperar ao morrer na hunt
                    </div>
                    <div className="text-[11px] text-muted">
                      Cura na Enfermeira Joy e volta para a mesma hunt automaticamente.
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
                      Compra direto via Script WS (sem clicar em menus) respeitando o teto de Gold.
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
                      Hunt para retorno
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
                        <span className="font-mono-num">{o.totalCost.toLocaleString('pt-BR')}g</span>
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

            {/* Account Automation Log */}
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
      </div>
    </div>
  );
}
