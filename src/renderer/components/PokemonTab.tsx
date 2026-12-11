import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Flame,
  Gauge,
  Gem,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Swords
} from 'lucide-react';
import { useState } from 'react';
import {
  AccountRuntimeState,
  ParsedPokemonSheet,
  PokemonType,
  PotencyTier
} from '../../core/types';
import {
  analyzePokemon,
  calculateGoldMarketNet,
  calculatePokemonGemFee
} from '../../core/wiki/pokemon';
import { studyPokemonBuild } from '../../core/wiki/study-guide';
import { ALL_TYPES } from '../../core/wiki/types';
import { PokeOrb } from './PokeOrb';

interface PokemonTabProps {
  account: AccountRuntimeState;
  onInspectManual: (sheet: ParsedPokemonSheet) => void;
  onSelectFromHistory: (sheet: ParsedPokemonSheet) => void;
}

function getNotePillStyle(note: number | null | undefined, label?: string) {
  if (label === 'INESTIMÁVEL') {
    return { backgroundColor: 'var(--color-lilac)', color: 'var(--color-lilac-ink)' };
  }
  if (note === null || note === undefined) {
    return { backgroundColor: 'var(--color-chip)', color: 'var(--color-muted)' };
  }
  if (note >= 7) {
    return { backgroundColor: 'var(--color-lilac)', color: 'var(--color-lilac-ink)' };
  }
  if (note >= 5) {
    return { backgroundColor: 'var(--color-sage-soft)', color: 'var(--color-sage-ink)' };
  }
  if (note >= 3.5) {
    return { backgroundColor: 'var(--color-sun-soft)', color: 'var(--color-sun-ink)' };
  }
  return { backgroundColor: 'var(--color-chip)', color: 'var(--color-muted)' };
}

function getPotencyPillStyle(p: PotencyTier) {
  if (p === 5) return { backgroundColor: 'var(--color-sun)', color: '#161615' };
  if (p === 4) return { backgroundColor: 'var(--color-lilac)', color: 'var(--color-lilac-ink)' };
  if (p === 3) return { backgroundColor: 'var(--color-sky-soft)', color: 'var(--color-sky-ink)' };
  return { backgroundColor: 'var(--color-chip)', color: 'var(--color-ink)' };
}

const VERDICT_PILLS: Record<
  string,
  { bg: string; fg: string; icon: typeof ShieldCheck }
> = {
  emerald: { bg: 'var(--color-sage-soft)', fg: 'var(--color-sage-ink)', icon: ShieldCheck },
  violet: { bg: 'var(--color-lilac)', fg: 'var(--color-lilac-ink)', icon: Star },
  amber: { bg: 'var(--color-sun-soft)', fg: 'var(--color-sun-ink)', icon: Flame },
  sky: { bg: 'var(--color-sky-soft)', fg: 'var(--color-sky-ink)', icon: Gem },
  slate: { bg: 'var(--color-chip)', fg: 'var(--color-ink)', icon: Coins }
};

export function PokemonTab({
  account,
  onInspectManual,
  onSelectFromHistory
}: PokemonTabProps) {
  const [showSimulator, setShowSimulator] = useState(false);
  const [simSpecies, setSimSpecies] = useState('Charmander');
  const [simLevel, setSimLevel] = useState(10);
  const [simPotency, setSimPotency] = useState<PotencyTier>(1);
  const [simQuality, setSimQuality] = useState(1.6);
  const [simIvTotal, setSimIvTotal] = useState(162);
  const [simNote, setSimNote] = useState<string>('4.5');
  const [simShiny, setSimShiny] = useState(false);
  const [simLegendary, setSimLegendary] = useState(false);
  const [simType, setSimType] = useState<PokemonType>('FIRE');
  const [gemPrice, setGemPrice] = useState(1000);
  const [coinPrice, setCoinPrice] = useState(1000000);

  const trainerLevel = account.telemetry.trainerLevel ?? account.config.manualLevel;
  const current = account.lastPokemon;
  const analysis = current ? analyzePokemon(current, trainerLevel) : null;
  const buildStudy = current ? studyPokemonBuild(current) : null;

  const gemPreview = calculatePokemonGemFee(gemPrice);
  const coinPreview = calculateGoldMarketNet(coinPrice);

  const handleSimulate = () => {
    const parsedNote = simNote.trim() === '' ? null : Number(simNote.replace(',', '.'));
    onInspectManual({
      species: simSpecies.trim() || 'Pokemon',
      level: Math.max(1, simLevel),
      types: [simType],
      potency: simPotency,
      quality: simQuality,
      ivTotal: Math.min(192, Math.max(6, simIvTotal)),
      note: simLegendary ? null : Number.isFinite(parsedNote) ? parsedNote : null,
      noteLabel: simLegendary ? 'INESTIMÁVEL' : undefined,
      isShiny: simShiny,
      isLegendary: simLegendary,
      source: 'manual',
      detectedAt: Date.now()
    });
    setShowSimulator(false);
  };

  return (
    <div className="space-y-4 text-xs">
      {!current || !analysis || !buildStudy ? (
        /* Editorial Viewfinder Pokédex Lens */
        <div className="relative mat-card px-6 py-10 text-center space-y-4 overflow-hidden">
          <span className="bracket-tl" aria-hidden="true" />
          <span className="bracket-tr" aria-hidden="true" />
          <span className="bracket-bl" aria-hidden="true" />
          <span className="bracket-br" aria-hidden="true" />

          <div className="flex justify-center">
            <PokeOrb size="lg" tone="live" />
          </div>

          <div className="space-y-1">
            <h3 className="text-[14px] font-medium text-ink">Pokédex automática pronta</h3>
            <p className="text-[12px] text-muted leading-relaxed max-w-[240px] mx-auto">
              Abra qualquer Pokémon na Equipe, Depot, Coleção ou Mercado dentro do jogo — a análise
              e o estudo de build aparecem aqui sozinhos.
            </p>
          </div>
        </div>
      ) : (
        <>
          <article className="mat-card p-3.5 space-y-3">
            <div className="inner-sheet rounded-2xl p-4 space-y-3.5">
              {/* Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    {current.isShiny && (
                      <Sparkles
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: 'var(--color-lilac-ink)' }}
                        strokeWidth={2}
                        aria-label="Shiny"
                      />
                    )}
                    <h3 className="text-[15px] font-semibold text-ink truncate">
                      {current.species}
                    </h3>
                    <span className="font-mono-num text-[11px] px-2 py-0.5 rounded-full bg-chip text-muted shrink-0">
                      Nv {current.level}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {current.types.map((t) => {
                      const meta = ALL_TYPES.find((m) => m.id === t);
                      const color = meta?.color ?? '#8a8a85';
                      return (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-wash border border-soft text-[10px] font-medium text-ink"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: color }}
                            aria-hidden="true"
                          />
                          {meta?.labelPt ?? t}
                        </span>
                      );
                    })}
                    {current.zMove && (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                        style={{
                          backgroundColor: 'var(--color-sun-soft)',
                          color: 'var(--color-sun-ink)'
                        }}
                      >
                        Z-Move {current.zMove.category}:{current.zMove.type}
                      </span>
                    )}
                    {current.hasAoE && (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                        style={{
                          backgroundColor: 'var(--color-poke-soft)',
                          color: 'var(--color-poke-ink)'
                        }}
                      >
                        TM AoE
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[10px] text-subtle">Mult.</div>
                  <div className="font-mono-num text-sm font-semibold text-ink">
                    ×{analysis.multiplier}
                  </div>
                </div>
              </div>

              {/* Verdict Pill */}
              {(() => {
                const v = VERDICT_PILLS[analysis.verdictColor] ?? VERDICT_PILLS.slate;
                const Icon = v.icon;
                return (
                  <div
                    className="rounded-xl px-3 py-2 flex items-center gap-2 text-xs font-medium"
                    style={{ backgroundColor: v.bg, color: v.fg }}
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{analysis.verdictLabel}</span>
                  </div>
                );
              })()}

              {/* 3-Column Hairline Stats */}
              <div className="grid grid-cols-3 gap-2 pt-0.5">
                <div className="rounded-xl bg-wash p-2 text-center space-y-0.5">
                  <div className="text-[10px] text-subtle">Potência</div>
                  <span
                    className="inline-block font-mono-num text-xs font-semibold px-2 py-0.5 rounded-full"
                    style={getPotencyPillStyle(current.potency)}
                  >
                    P{current.potency}
                  </span>
                </div>

                <div className="rounded-xl bg-wash p-2 text-center space-y-0.5">
                  <div className="text-[10px] text-subtle">Qualidade</div>
                  <div className="font-mono-num text-xs font-semibold text-ink">
                    {current.quality.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-muted">{analysis.qualityLabel}</div>
                </div>

                <div className="rounded-xl bg-wash p-2 text-center space-y-0.5">
                  <div className="text-[10px] text-subtle">Nota</div>
                  <span
                    className="inline-block font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-full max-w-full truncate"
                    style={getNotePillStyle(current.note, current.noteLabel)}
                  >
                    {current.noteLabel ??
                      (current.note !== null && current.note !== undefined
                        ? current.note.toFixed(2)
                        : '—')}
                  </span>
                </div>
              </div>

              {/* IV Meter */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-subtle">IV Total</span>
                  <span className="font-mono-num font-medium text-ink">
                    {current.ivTotal} / 192{' '}
                    <span className="text-subtle">({analysis.ivPct}%)</span>
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-chip overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(3, analysis.ivPct))}%`,
                      backgroundColor: 'var(--color-cta-bg)'
                    }}
                  />
                </div>
              </div>

              {/* Reasons */}
              <div className="space-y-1.5 pt-2 border-t border-rule text-[12px] text-muted leading-relaxed">
                {analysis.reasons.map((r, i) => (
                  <p key={i}>{r}</p>
                ))}
              </div>

              {/* Warnings */}
              {analysis.warnings.length > 0 && (
                <div
                  className="rounded-xl p-2.5 space-y-1.5 text-[11px] border"
                  style={{
                    backgroundColor: 'var(--color-poke-soft)',
                    borderColor: 'var(--color-poke)',
                    color: 'var(--color-poke-ink)'
                  }}
                >
                  {analysis.warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <AlertCircle
                        className="w-3.5 h-3.5 shrink-0 mt-0.5"
                        style={{ color: 'var(--color-poke)' }}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span className="leading-snug">{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Speed */}
              {analysis.speedInfo && (
                <div className="pt-2 border-t border-rule flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-subtle">
                    <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                    IV SPD {current.ivs?.speed}
                  </span>
                  <span className="font-mono-num text-ink">
                    Básico {analysis.speedInfo.investidaSec}s · 600 em{' '}
                    {analysis.speedInfo.move600CooldownSec}s
                  </span>
                </div>
              )}

              {/* Estudo de Build (Wiki) */}
              <div className="pt-2.5 border-t border-rule space-y-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink inline-flex items-center gap-1.5">
                    <Swords className="w-3.5 h-3.5 text-subtle" aria-hidden="true" />
                    Estudo de Build
                  </span>
                  {buildStudy.recommendedZMoveCategory && (
                    <span
                      className="font-mono-num text-[10px] px-2 py-0.5 rounded-full font-medium"
                      style={{
                        backgroundColor: 'var(--color-sky-soft)',
                        color: 'var(--color-sky-ink)'
                      }}
                    >
                      Z-Move {buildStudy.recommendedZMoveCategory === 'F' ? 'Físico (F:)' : 'Especial (E:)'}
                    </span>
                  )}
                </div>

                {buildStudy.pvpRange && (
                  <div className="flex items-center justify-between rounded-xl bg-wash px-2.5 py-1.5 border border-soft">
                    <span className="inline-flex items-center gap-1.5 text-subtle">
                      <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                      Alcance PvP
                    </span>
                    <span className="font-medium text-ink">
                      {buildStudy.pvpRange.label}{' '}
                      <span className="font-mono-num text-subtle">
                        (folga {buildStudy.pvpRange.gap >= 0 ? '+' : ''}
                        {buildStudy.pvpRange.gap})
                      </span>
                    </span>
                  </div>
                )}

                <div className="space-y-1.5 text-muted leading-relaxed">
                  <p>
                    <span className="font-medium text-ink">Z-Move:</span> {buildStudy.zMoveAdvice}
                  </p>
                  <p>
                    <span className="font-medium text-ink">Investida:</span>{' '}
                    {buildStudy.basicAttackNote}
                  </p>
                  <p>
                    <span className="font-medium text-ink">Refino:</span> {buildStudy.refinoAdvice}
                  </p>
                </div>
              </div>

              {/* Market Net Preview */}
              {analysis.marketEligible && (
                <div className="pt-2.5 border-t border-rule space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-ink">Líquido no Mercado</span>
                    <span
                      className="text-[10px] px-2 py-0.5 rounded-full font-medium"
                      style={{
                        backgroundColor: 'var(--color-lilac)',
                        color: 'var(--color-lilac-ink)'
                      }}
                    >
                      {analysis.marketCurrencyRule === 'GEMAS_ONLY' ? 'Só Gemas' : 'Gemas / Coins'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <label htmlFor="gem-sim-input" className="text-subtle">
                        Gemas
                      </label>
                      <input
                        id="gem-sim-input"
                        type="number"
                        min={1}
                        value={gemPrice}
                        onChange={(e) => setGemPrice(Number(e.target.value) || 0)}
                        className="w-20 bg-wash border border-soft rounded-full px-2.5 py-0.5 text-ink font-mono-num"
                      />
                    </div>
                    <span
                      className="font-mono-num font-medium"
                      style={{ color: 'var(--color-sage-ink)' }}
                    >
                      {gemPreview.netGems.toLocaleString('pt-BR')} (-{gemPreview.effectiveRatePct}%)
                    </span>
                  </div>

                  {analysis.marketCurrencyRule === 'COINS_OR_GEMAS' && (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <label htmlFor="coin-sim-input" className="text-subtle">
                          Coins
                        </label>
                        <input
                          id="coin-sim-input"
                          type="number"
                          min={1}
                          value={coinPrice}
                          onChange={(e) => setCoinPrice(Number(e.target.value) || 0)}
                          className="w-24 bg-wash border border-soft rounded-full px-2.5 py-0.5 text-ink font-mono-num"
                        />
                      </div>
                      <span
                        className="font-mono-num font-medium"
                        style={{ color: 'var(--color-sun-ink)' }}
                      >
                        {coinPreview.netCoins.toLocaleString('pt-BR')} (-15%)
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </article>

          {account.pokemonHistory.length > 1 && (
            <div className="space-y-1.5">
              <div className="text-[11px] text-subtle px-1">Escaneados nesta sessão</div>
              <div className="flex flex-wrap gap-1.5">
                {account.pokemonHistory.map((item, idx) => (
                  <button
                    key={`${item.species}-${item.detectedAt}-${idx}`}
                    type="button"
                    onClick={() => onSelectFromHistory(item)}
                    className="px-2.5 py-1 rounded-full bg-wash hover-chip border border-soft text-[11px] text-ink transition-colors cursor-pointer"
                  >
                    {item.species}{' '}
                    <span className="font-mono-num text-muted">P{item.potency}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Collapsible Simulator */}
      <div className="rounded-2xl bg-wash border border-rule overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSimulator((s) => !s)}
          aria-expanded={showSimulator}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-medium text-ink hover-chip transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
            Simular um Pokémon manualmente
          </span>
          {showSimulator ? (
            <ChevronUp className="w-3.5 h-3.5 text-subtle" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-subtle" aria-hidden="true" />
          )}
        </button>

        {showSimulator && (
          <div className="p-3.5 pt-2.5 bg-surface border-t border-rule grid grid-cols-2 gap-2.5 text-[11px]">
            <div>
              <label htmlFor="sim-species" className="text-subtle block mb-1">
                Espécie
              </label>
              <input
                id="sim-species"
                value={simSpecies}
                onChange={(e) => setSimSpecies(e.target.value)}
                className="w-full bg-wash border border-soft rounded-lg px-2.5 py-1.5 text-ink"
              />
            </div>
            <div>
              <label htmlFor="sim-type" className="text-subtle block mb-1">
                Tipo
              </label>
              <select
                id="sim-type"
                value={simType}
                onChange={(e) => setSimType(e.target.value as PokemonType)}
                className="w-full bg-wash border border-soft rounded-lg px-2.5 py-1.5 text-ink"
              >
                {ALL_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.labelPt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sim-lvl" className="text-subtle block mb-1">
                Nível
              </label>
              <input
                id="sim-lvl"
                type="number"
                value={simLevel}
                onChange={(e) => setSimLevel(Number(e.target.value) || 1)}
                className="w-full bg-wash border border-soft rounded-lg px-2.5 py-1.5 text-ink font-mono-num"
              />
            </div>
            <div>
              <label htmlFor="sim-pot" className="text-subtle block mb-1">
                Potência
              </label>
              <select
                id="sim-pot"
                value={simPotency}
                onChange={(e) => setSimPotency(Number(e.target.value) as PotencyTier)}
                className="w-full bg-wash border border-soft rounded-lg px-2.5 py-1.5 text-ink"
              >
                {[1, 2, 3, 4, 5].map((p) => (
                  <option key={p} value={p}>
                    P{p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sim-qual" className="text-subtle block mb-1">
                Qualidade
              </label>
              <input
                id="sim-qual"
                type="number"
                step="0.01"
                value={simQuality}
                onChange={(e) => setSimQuality(Number(e.target.value) || 1)}
                className="w-full bg-wash border border-soft rounded-lg px-2.5 py-1.5 text-ink font-mono-num"
              />
            </div>
            <div>
              <label htmlFor="sim-iv" className="text-subtle block mb-1">
                IV Total
              </label>
              <input
                id="sim-iv"
                type="number"
                value={simIvTotal}
                onChange={(e) => setSimIvTotal(Number(e.target.value) || 6)}
                className="w-full bg-wash border border-soft rounded-lg px-2.5 py-1.5 text-ink font-mono-num"
              />
            </div>
            <div>
              <label htmlFor="sim-note" className="text-subtle block mb-1">
                Nota (N=)
              </label>
              <input
                id="sim-note"
                value={simNote}
                onChange={(e) => setSimNote(e.target.value)}
                disabled={simLegendary}
                className="w-full bg-wash border border-soft rounded-lg px-2.5 py-1.5 text-ink font-mono-num disabled:opacity-40"
              />
            </div>
            <div className="flex items-end gap-1.5 pb-0.5">
              <button
                type="button"
                aria-pressed={simShiny}
                onClick={() => setSimShiny((v) => !v)}
                style={simShiny ? { backgroundColor: 'var(--color-sun)', color: '#161615' } : undefined}
                className={`flex-1 py-1.5 rounded-full font-medium cursor-pointer transition-colors ${
                  simShiny ? '' : 'bg-chip text-muted'
                }`}
              >
                Shiny
              </button>
              <button
                type="button"
                aria-pressed={simLegendary}
                onClick={() => setSimLegendary((v) => !v)}
                style={
                  simLegendary
                    ? { backgroundColor: 'var(--color-lilac)', color: 'var(--color-lilac-ink)' }
                    : undefined
                }
                className={`flex-1 py-1.5 rounded-full font-medium cursor-pointer transition-colors ${
                  simLegendary ? '' : 'bg-chip text-muted'
                }`}
              >
                Lend.
              </button>
            </div>
            <button
              type="button"
              onClick={handleSimulate}
              className="col-span-2 h-8 rounded-full btn-cta font-medium cursor-pointer"
            >
              Avaliar simulação
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
