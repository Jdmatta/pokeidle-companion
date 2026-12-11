import {
  ChevronDown,
  ChevronUp,
  Coins,
  Flame,
  Gauge,
  Gem,
  Radar,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star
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
import { ALL_TYPES } from '../../core/wiki/types';

interface PokemonTabProps {
  account: AccountRuntimeState;
  onInspectManual: (sheet: ParsedPokemonSheet) => void;
  onSelectFromHistory: (sheet: ParsedPokemonSheet) => void;
}

function getNoteBadgeClass(note: number | null | undefined, label?: string): string {
  if (label === 'INESTIMÁVEL') {
    return 'bg-gradient-to-r from-violet-500/25 via-fuchsia-500/25 to-rose-500/25 text-fuchsia-200 border-fuchsia-400/50';
  }
  if (note === null || note === undefined) return 'bg-white/[0.05] text-slate-300 border-white/10';
  if (note >= 9) return 'bg-rose-500/25 text-rose-200 border-rose-400/60';
  if (note >= 8) return 'bg-pink-500/20 text-pink-200 border-pink-400/50';
  if (note >= 7) return 'bg-purple-500/20 text-purple-200 border-purple-400/50';
  if (note >= 6) return 'bg-violet-500/20 text-violet-200 border-violet-400/45';
  if (note >= 5) return 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50';
  if (note >= 4) return 'bg-green-500/15 text-green-300 border-green-400/40';
  if (note >= 3) return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
  if (note >= 2) return 'bg-amber-500/15 text-amber-200 border-amber-400/35';
  if (note >= 1) return 'bg-rose-500/15 text-rose-300 border-rose-400/35';
  return 'bg-slate-800 text-slate-400 border-slate-700';
}

function getPotencyClass(p: PotencyTier): string {
  switch (p) {
    case 5:
      return 'text-amber-300 border-amber-400/50 bg-amber-500/15';
    case 4:
      return 'text-violet-200 border-violet-400/50 bg-violet-500/15';
    case 3:
      return 'text-sky-200 border-sky-400/40 bg-sky-500/15';
    case 2:
      return 'text-emerald-200 border-emerald-400/35 bg-emerald-500/10';
    default:
      return 'text-slate-300 border-white/[0.08] bg-[#0b0b18]';
  }
}

const VERDICT_META: Record<
  string,
  { bg: string; icon: typeof ShieldCheck }
> = {
  emerald: {
    bg: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40',
    icon: ShieldCheck
  },
  violet: {
    bg: 'bg-violet-500/20 text-violet-100 border-violet-400/45',
    icon: Star
  },
  amber: {
    bg: 'bg-amber-500/15 text-amber-200 border-amber-400/40',
    icon: Flame
  },
  sky: {
    bg: 'bg-sky-500/15 text-sky-200 border-sky-400/40',
    icon: Gem
  },
  slate: {
    bg: 'bg-white/[0.06] text-slate-200 border-white/15',
    icon: Coins
  }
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
    <div className="space-y-3.5 text-xs">
      {!current || !analysis ? (
        <div className="rounded-2xl bg-gradient-to-b from-[#15152c] to-[#111122] border border-violet-400/20 p-6 text-center space-y-3">
          <div className="relative w-12 h-12 mx-auto flex items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-violet-500/20 motion-safe:animate-ping" />
            <div className="relative w-11 h-11 rounded-full bg-violet-600/20 border border-violet-400/45 flex items-center justify-center">
              <Radar className="w-5 h-5 text-violet-300" strokeWidth={1.75} aria-hidden="true" />
            </div>
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-sm font-bold text-white">
              Scanner Automático Ativo
            </h3>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Abra qualquer Pokémon na Equipe, Depot, Coleção ou Mercado dentro do jogo. A ficha é
              lida e avaliada aqui na hora.
            </p>
          </div>
        </div>
      ) : (
        <>
          <article className="rounded-2xl bg-[#131326] border border-white/[0.09] p-4 space-y-3.5">
            {/* Species Header */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2">
                  {current.isShiny && (
                    <Sparkles
                      className="w-4 h-4 text-amber-300 shrink-0"
                      strokeWidth={2}
                      aria-label="Shiny"
                    />
                  )}
                  <h3 className="font-display text-base font-bold text-white truncate">
                    {current.species}
                  </h3>
                  <span className="font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.07] text-slate-200 shrink-0">
                    Nv {current.level}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {current.types.map((t) => {
                    const meta = ALL_TYPES.find((m) => m.id === t);
                    const color = meta?.color ?? '#94a3b8';
                    return (
                      <span
                        key={t}
                        style={{
                          borderColor: `${color}66`,
                          backgroundColor: `${color}1f`
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold text-slate-100"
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
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[10px] font-semibold">
                      Z-Move {current.zMove.category}:{current.zMove.type}
                    </span>
                  )}
                  {current.hasAoE && (
                    <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/35 text-rose-200 text-[10px] font-semibold">
                      TM AoE
                    </span>
                  )}
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Stats</div>
                <div className="font-mono-num text-sm font-bold text-violet-200">
                  ×{analysis.multiplier}
                </div>
              </div>
            </div>

            {/* Verdict Banner */}
            {(() => {
              const meta = VERDICT_META[analysis.verdictColor] ?? VERDICT_META.slate;
              const VerdictIcon = meta.icon;
              return (
                <div
                  className={`rounded-xl border px-3 py-2.5 flex items-center gap-2 font-semibold text-xs ${meta.bg}`}
                >
                  <VerdictIcon className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{analysis.verdictLabel}</span>
                </div>
              );
            })()}

            {/* Stat Strip */}
            <div className="grid grid-cols-3 gap-2">
              <div
                className={`rounded-xl border p-2 text-center ${getPotencyClass(current.potency)}`}
              >
                <div className="text-[10px] opacity-80">Potência</div>
                <div className="font-display text-sm font-bold">P{current.potency}</div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#0b0b18] p-2 text-center">
                <div className="text-[10px] text-slate-400">Qualidade</div>
                <div className="font-mono-num text-sm font-bold text-white">
                  {current.quality.toFixed(2)}
                </div>
                <div className="text-[9px] text-slate-400">{analysis.qualityLabel}</div>
              </div>

              <div
                className={`rounded-xl border p-2 text-center ${getNoteBadgeClass(
                  current.note,
                  current.noteLabel
                )}`}
              >
                <div className="text-[10px] opacity-80">Nota</div>
                <div className="font-mono-num text-sm font-bold truncate">
                  {current.noteLabel ??
                    (current.note !== null && current.note !== undefined
                      ? current.note.toFixed(2)
                      : '—')}
                </div>
              </div>
            </div>

            {/* IV Progress Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">IV Total</span>
                <span className="font-mono-num font-semibold text-slate-100">
                  {current.ivTotal} / 192{' '}
                  <span className="text-violet-300">({analysis.ivPct}%)</span>
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#080812] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-400"
                  style={{ width: `${Math.min(100, Math.max(3, analysis.ivPct))}%` }}
                />
              </div>
            </div>

            {/* Reasons */}
            <div className="space-y-1.5 pt-1 text-[11px] text-slate-300 leading-relaxed">
              {analysis.reasons.map((r, i) => (
                <p key={i} className="pl-2.5 border-l-2 border-violet-500/40">
                  {r}
                </p>
              ))}
            </div>

            {/* Warnings */}
            {analysis.warnings.length > 0 && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-2.5 space-y-1.5 text-[11px] text-amber-100">
                {analysis.warnings.map((w, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <ShieldAlert
                      className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span className="leading-snug">{w}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Speed Info */}
            {analysis.speedInfo && (
              <div className="rounded-xl bg-[#0b0b18] border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <Gauge className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  IV SPD {current.ivs?.speed}
                </span>
                <span className="font-mono-num text-sky-300">
                  Básico {analysis.speedInfo.investidaSec}s · 600 em{' '}
                  {analysis.speedInfo.move600CooldownSec}s
                </span>
              </div>
            )}

            {/* Market Net Preview */}
            {analysis.marketEligible && (
              <div className="rounded-xl bg-[#0b0b18] border border-white/[0.06] p-3 space-y-2 text-[11px]">
                <div className="font-semibold text-slate-200 flex items-center justify-between">
                  <span>Simulador líquido do Mercado</span>
                  <span className="text-[10px] text-violet-300">
                    {analysis.marketCurrencyRule === 'GEMAS_ONLY' ? 'Só Gemas' : 'Gemas / Coins'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="gem-sim-input" className="text-slate-400">
                      Gemas
                    </label>
                    <input
                      id="gem-sim-input"
                      type="number"
                      min={1}
                      value={gemPrice}
                      onChange={(e) => setGemPrice(Number(e.target.value) || 0)}
                      className="w-20 bg-[#141428] border border-white/[0.1] rounded-md px-2 py-0.5 text-white font-mono-num"
                    />
                  </div>
                  <span className="font-mono-num text-emerald-300 font-semibold">
                    {gemPreview.netGems.toLocaleString('pt-BR')} (-{gemPreview.effectiveRatePct}%)
                  </span>
                </div>

                {analysis.marketCurrencyRule === 'COINS_OR_GEMAS' && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <label htmlFor="coin-sim-input" className="text-slate-400">
                        Coins
                      </label>
                      <input
                        id="coin-sim-input"
                        type="number"
                        min={1}
                        value={coinPrice}
                        onChange={(e) => setCoinPrice(Number(e.target.value) || 0)}
                        className="w-24 bg-[#141428] border border-white/[0.1] rounded-md px-2 py-0.5 text-white font-mono-num"
                      />
                    </div>
                    <span className="font-mono-num text-amber-300 font-semibold">
                      {coinPreview.netCoins.toLocaleString('pt-BR')} (-15%)
                    </span>
                  </div>
                )}
              </div>
            )}
          </article>

          {account.pokemonHistory.length > 1 && (
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 px-1">
                Escaneados nesta sessão
              </div>
              <div className="flex flex-wrap gap-1.5">
                {account.pokemonHistory.map((item, idx) => (
                  <button
                    key={`${item.species}-${item.detectedAt}-${idx}`}
                    type="button"
                    onClick={() => onSelectFromHistory(item)}
                    className="px-2.5 py-1 rounded-lg bg-[#131326] hover:bg-[#1c1b36] border border-white/[0.08] text-[11px] text-slate-200 transition-colors cursor-pointer"
                  >
                    {item.species} <span className="font-mono-num text-violet-300">P{item.potency}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Collapsible Simulator */}
      <div className="rounded-xl bg-[#131326] border border-white/[0.08] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSimulator((s) => !s)}
          aria-expanded={showSimulator}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-semibold text-slate-300 hover:bg-white/[0.04] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" aria-hidden="true" />
            Testar / simular um Pokémon
          </span>
          {showSimulator ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          )}
        </button>

        {showSimulator && (
          <div className="p-3.5 pt-2 border-t border-white/[0.07] grid grid-cols-2 gap-2.5 text-[11px]">
            <div>
              <label htmlFor="sim-species" className="text-slate-400 block mb-1">
                Espécie
              </label>
              <input
                id="sim-species"
                value={simSpecies}
                onChange={(e) => setSimSpecies(e.target.value)}
                className="w-full bg-[#0b0b18] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label htmlFor="sim-type" className="text-slate-400 block mb-1">
                Tipo
              </label>
              <select
                id="sim-type"
                value={simType}
                onChange={(e) => setSimType(e.target.value as PokemonType)}
                className="w-full bg-[#0b0b18] border border-white/[0.1] rounded-lg px-2 py-1.5 text-white"
              >
                {ALL_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.labelPt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sim-lvl" className="text-slate-400 block mb-1">
                Nível
              </label>
              <input
                id="sim-lvl"
                type="number"
                value={simLevel}
                onChange={(e) => setSimLevel(Number(e.target.value) || 1)}
                className="w-full bg-[#0b0b18] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-white font-mono-num"
              />
            </div>
            <div>
              <label htmlFor="sim-pot" className="text-slate-400 block mb-1">
                Potência
              </label>
              <select
                id="sim-pot"
                value={simPotency}
                onChange={(e) => setSimPotency(Number(e.target.value) as PotencyTier)}
                className="w-full bg-[#0b0b18] border border-white/[0.1] rounded-lg px-2 py-1.5 text-white"
              >
                {[1, 2, 3, 4, 5].map((p) => (
                  <option key={p} value={p}>
                    P{p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sim-qual" className="text-slate-400 block mb-1">
                Qualidade
              </label>
              <input
                id="sim-qual"
                type="number"
                step="0.01"
                value={simQuality}
                onChange={(e) => setSimQuality(Number(e.target.value) || 1)}
                className="w-full bg-[#0b0b18] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-white font-mono-num"
              />
            </div>
            <div>
              <label htmlFor="sim-iv" className="text-slate-400 block mb-1">
                IV Total
              </label>
              <input
                id="sim-iv"
                type="number"
                value={simIvTotal}
                onChange={(e) => setSimIvTotal(Number(e.target.value) || 6)}
                className="w-full bg-[#0b0b18] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-white font-mono-num"
              />
            </div>
            <div>
              <label htmlFor="sim-note" className="text-slate-400 block mb-1">
                Nota (N=)
              </label>
              <input
                id="sim-note"
                value={simNote}
                onChange={(e) => setSimNote(e.target.value)}
                disabled={simLegendary}
                className="w-full bg-[#0b0b18] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-white font-mono-num disabled:opacity-40"
              />
            </div>
            <div className="flex items-end gap-2 pb-1">
              <button
                type="button"
                aria-pressed={simShiny}
                onClick={() => setSimShiny((v) => !v)}
                className={`flex-1 py-1.5 rounded-lg border font-semibold cursor-pointer transition-colors ${
                  simShiny
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                    : 'bg-[#0b0b18] text-slate-400 border-white/[0.08]'
                }`}
              >
                Shiny
              </button>
              <button
                type="button"
                aria-pressed={simLegendary}
                onClick={() => setSimLegendary((v) => !v)}
                className={`flex-1 py-1.5 rounded-lg border font-semibold cursor-pointer transition-colors ${
                  simLegendary
                    ? 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/50'
                    : 'bg-[#0b0b18] text-slate-400 border-white/[0.08]'
                }`}
              >
                Lend.
              </button>
            </div>
            <button
              type="button"
              onClick={handleSimulate}
              className="col-span-2 h-8 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold transition-colors cursor-pointer"
            >
              Avaliar simulação
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
