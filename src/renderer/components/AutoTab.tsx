import {
  AlertCircle,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  X
} from 'lucide-react';
import { useState } from 'react';
import {
  NPC_CATALOG,
  planRestock
} from '../../core/automation/restock-planner';
import {
  AccountAutomationConfig,
  AccountRuntimeState,
  NpcItemCategory,
  RestockItemRule
} from '../../core/types';

interface AutoTabProps {
  account: AccountRuntimeState;
  onUpdateAutomation: (patch: Partial<AccountAutomationConfig>) => void;
  onTriggerManual: () => void;
  onTriggerManualBuy: () => void;
  onResetDeathLoop: () => void;
}

function MiniSwitch({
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
      className="relative w-9 h-5 rounded-full transition-colors duration-200 cursor-pointer shrink-0 flex items-center"
      style={{
        backgroundColor: checked ? 'var(--color-cta-bg)' : 'var(--color-faint)'
      }}
    >
      <span
        className={`block w-3.5 h-3.5 rounded-full transition-transform duration-200 ${
          checked ? 'translate-x-[19px]' : 'translate-x-[3px]'
        }`}
        style={{ backgroundColor: checked ? 'var(--color-cta-ink)' : '#ffffff' }}
      />
    </button>
  );
}

export function AutoTab({
  account,
  onUpdateAutomation,
  onTriggerManual,
  onTriggerManualBuy,
  onResetDeathLoop
}: AutoTabProps) {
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
    <div className="space-y-4 text-xs">
      {/* Live Script Engine Status Pill */}
      <div className="flex items-center justify-between gap-2 px-1">
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-medium"
          style={
            rt.wsConnected
              ? { backgroundColor: 'var(--color-sage-soft)', color: 'var(--color-sage-ink)' }
              : { backgroundColor: 'var(--color-sun-soft)', color: 'var(--color-sun-ink)' }
          }
        >
          <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>
            {rt.wsConnected
              ? 'Script WS direto ativo'
              : 'Aguardando WS (recarregue a aba do jogo)'}
          </span>
        </span>
        {rt.availableHunts.length > 0 && (
          <span className="font-mono-num text-[10px] text-subtle">
            {rt.availableHunts.length} hunts
          </span>
        )}
      </div>

      {/* Death-loop paused banner */}
      {rt.phase === 'paused_loop' && (
        <div
          role="alert"
          className="rounded-2xl p-3 space-y-2 border"
          style={{
            backgroundColor: 'var(--color-poke-soft)',
            borderColor: 'var(--color-poke)',
            color: 'var(--color-poke-ink)'
          }}
        >
          <div className="flex items-start gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Automação pausada: mais de {cfg.maxDeathsIn5Min} mortes em 5 min (evita perder 10% XP
              em loop).
            </span>
          </div>
          <button
            type="button"
            onClick={onResetDeathLoop}
            className="h-7 px-3 rounded-full btn-cta text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Rearmar proteção
          </button>
        </div>
      )}

      {/* Master Switches + Target Hunt */}
      <section className="mat-card p-3.5 space-y-3">
        <div className="inner-sheet rounded-2xl px-3.5 py-1 divide-y divide-[var(--color-rule)]">
          <div className="py-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="font-medium text-ink">Recuperar ao morrer na hunt</div>
              <div className="text-[11px] text-muted">
                Cura na Enfermeira Joy e volta para a mesma hunt via Script.
              </div>
            </div>
            <MiniSwitch
              checked={cfg.autoRecoverEnabled}
              onChange={(v) => onUpdateAutomation({ autoRecoverEnabled: v })}
              label="Ativar recuperação automática ao morrer"
            />
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="font-medium text-ink">Comprar itens no Market NPC</div>
              <div className="text-[11px] text-muted">
                Compra direto via Script (sem abrir janelas) antes de voltar.
              </div>
            </div>
            <MiniSwitch
              checked={cfg.autoBuyEnabled}
              onChange={(v) => onUpdateAutomation({ autoBuyEnabled: v })}
              label="Ativar compra automática no Market NPC"
            />
          </div>

          <div className="py-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="auto-hunt-input" className="text-[11px] text-subtle">
                Hunt para retorno
              </label>
              {rt.lastKnownHunt && (
                <span className="text-[10px] text-muted truncate max-w-[180px]" title={rt.lastKnownHuntSlug ?? rt.lastKnownHunt}>
                  Detectada: <strong className="text-ink font-medium">{rt.lastKnownHunt}</strong>
                </span>
              )}
            </div>
            <div className="relative flex items-center">
              <input
                id="auto-hunt-input"
                list="auto-hunts-list"
                placeholder={
                  rt.lastKnownHunt
                    ? `Automática (${rt.lastKnownHunt})`
                    : 'Automática (ou escolha/digite uma hunt)'
                }
                value={cfg.pinnedHuntName}
                onChange={(e) => onUpdateAutomation({ pinnedHuntName: e.target.value })}
                className="w-full rounded-xl bg-wash border border-soft pl-3 pr-8 py-1.5 text-xs text-ink"
              />
              {cfg.pinnedHuntName && (
                <button
                  type="button"
                  onClick={() => onUpdateAutomation({ pinnedHuntName: '' })}
                  aria-label="Limpar hunt fixa e usar detecção automática"
                  title="Voltar para detecção automática"
                  className="absolute right-2 text-subtle hover:text-ink cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            {rt.availableHunts.length > 0 && (
              <datalist id="auto-hunts-list">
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
      <section className="mat-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-medium text-ink inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
            Proteção de Gold
          </span>
          <span className="font-mono-num text-[11px] text-ink font-medium">
            {account.telemetry.currentGold !== null
              ? `Bolsa: ${account.telemetry.currentGold.toLocaleString('pt-BR')}g`
              : 'Lendo bolsa...'}
          </span>
        </div>

        <div className="inner-sheet rounded-2xl p-3 grid grid-cols-2 gap-2.5 text-[11px]">
          <div>
            <label htmlFor="auto-max-spend" className="text-subtle block mb-1">
              Gold máx. p/ gastar
            </label>
            <input
              id="auto-max-spend"
              type="number"
              min={0}
              step={1000}
              value={cfg.maxGoldToSpend}
              onChange={(e) =>
                onUpdateAutomation({ maxGoldToSpend: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full rounded-lg bg-wash border border-soft px-2.5 py-1.5 text-ink font-mono-num font-medium"
            />
          </div>

          <div>
            <label htmlFor="auto-min-keep" className="text-subtle block mb-1">
              Gold mín. na bolsa
            </label>
            <input
              id="auto-min-keep"
              type="number"
              min={0}
              step={1000}
              value={cfg.minGoldToKeep}
              onChange={(e) =>
                onUpdateAutomation({ minGoldToKeep: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full rounded-lg bg-wash border border-soft px-2.5 py-1.5 text-ink font-mono-num font-medium"
            />
          </div>

          <div className="col-span-2 flex items-center justify-between pt-1 border-t border-rule">
            <label htmlFor="auto-max-deaths" className="text-subtle">
              Pausar se morrer mais de X vezes em 5 min
            </label>
            <input
              id="auto-max-deaths"
              type="number"
              min={1}
              max={20}
              value={cfg.maxDeathsIn5Min}
              onChange={(e) =>
                onUpdateAutomation({
                  maxDeathsIn5Min: Math.max(1, Math.min(20, Number(e.target.value) || 3))
                })
              }
              className="w-14 rounded-lg bg-wash border border-soft px-2 py-1 text-center text-ink font-mono-num font-medium"
            />
          </div>
        </div>
      </section>

      {/* Item Restock Config */}
      <section className="mat-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-ink inline-flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5 text-subtle" aria-hidden="true" />
            Lista de compras (prioridade)
          </span>
          <div className="flex items-center gap-1 bg-chip rounded-full p-0.5">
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
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${
                  itemCategory === cat ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="inner-sheet rounded-2xl divide-y divide-[var(--color-rule)]">
          {visibleCatalog.map((item) => {
            const rule = cfg.items.find((r) => r.itemId === item.id) ?? {
              itemId: item.id,
              enabled: false,
              minStock: 10,
              targetStock: 30
            };
            const invQty = account.telemetry.inventory[item.id];
            return (
              <div key={item.id} className="px-3 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-ink flex items-center gap-1.5">
                      <span>{item.name}</span>
                      <span className="font-mono-num text-[10px] text-subtle">
                        {item.price.toLocaleString('pt-BR')}g
                      </span>
                    </div>
                    <div className="text-[10px] text-muted">
                      {item.effect}
                      {invQty !== undefined ? ` · Mochila: ${invQty.toLocaleString('pt-BR')}` : ''}
                    </div>
                  </div>
                  <MiniSwitch
                    checked={rule.enabled}
                    onChange={(v) => updateItemRule(item.id, { enabled: v })}
                    label={`Ativar compra de ${item.name}`}
                  />
                </div>

                {rule.enabled && (
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="flex items-center justify-between rounded-lg bg-wash px-2 py-1 border border-soft">
                      <span className="text-subtle">Comprar se ≤</span>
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
                        aria-label={`Estoque mínimo para ${item.name}`}
                        className="w-12 bg-transparent text-right font-mono-num font-medium text-ink focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-wash px-2 py-1 border border-soft">
                      <span className="text-subtle">Alvo</span>
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        value={rule.targetStock}
                        onChange={(e) =>
                          updateItemRule(item.id, {
                            targetStock: Math.max(1, Math.min(9999, Number(e.target.value) || 1))
                          })
                        }
                        aria-label={`Estoque alvo para ${item.name}`}
                        className="w-12 bg-transparent text-right font-mono-num font-medium text-ink focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Dry-run Budget Preview + Manual Triggers */}
      <section className="mat-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-ink">Simulação do ciclo</span>
          {account.telemetry.currentGold === null && (
            <div className="flex items-center gap-1 text-[10px]">
              <span className="text-subtle">Gold teste:</span>
              <input
                type="number"
                min={0}
                step={5000}
                value={simGoldInput}
                onChange={(e) => setSimGoldInput(Math.max(0, Number(e.target.value) || 0))}
                className="w-20 rounded-full bg-surface border border-soft px-2 py-0.5 font-mono-num text-ink text-right"
              />
            </div>
          )}
        </div>

        <div className="inner-sheet rounded-2xl p-3 space-y-1.5 text-[11px]">
          <div className="flex justify-between">
            <span className="text-subtle">Orçamento livre p/ ciclo</span>
            <span className="font-mono-num font-medium text-ink">
              {previewPlan.effectiveBudget.toLocaleString('pt-BR')} Coins
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-subtle">Gasto previsto agora</span>
            <span className="font-mono-num font-medium" style={{ color: 'var(--color-poke)' }}>
              {previewPlan.totalCost.toLocaleString('pt-BR')} Coins
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-subtle">Saldo garantido após compra</span>
            <span className="font-mono-num font-medium" style={{ color: 'var(--color-sage-ink)' }}>
              {previewPlan.projectedRemainingGold.toLocaleString('pt-BR')} Coins
            </span>
          </div>

          {previewPlan.orders.length > 0 && (
            <div className="pt-1.5 border-t border-rule text-[10px] text-muted space-y-0.5">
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

        <div className="space-y-1.5">
          <button
            type="button"
            onClick={onTriggerManualBuy}
            disabled={rt.phase !== 'idle'}
            className="w-full h-9 rounded-full btn-cta text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {rt.phase === 'buying' ? 'Comprando via Script...' : 'Comprar itens agora (Script)'}
            </span>
          </button>

          <button
            type="button"
            onClick={onTriggerManual}
            disabled={rt.phase !== 'idle'}
            className="w-full h-8 rounded-full bg-surface hover-chip border border-soft text-[11px] font-medium text-ink flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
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

      {/* Live Automation Log */}
      {rt.logs.length > 0 && (
        <section className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-subtle px-1">
            <span>Log recente ({rt.recoveriesCount} ciclos)</span>
            <span className="font-mono-num">
              Gasto: {rt.goldSpentSession.toLocaleString('pt-BR')}g
            </span>
          </div>
          <div className="rounded-2xl bg-wash border border-rule divide-y divide-[var(--color-rule)] max-h-44 overflow-y-auto">
            {rt.logs.slice(0, 10).map((entry) => (
              <div key={entry.id} className="px-3 py-2 text-[11px] flex items-start justify-between gap-2">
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
        </section>
      )}
    </div>
  );
}
