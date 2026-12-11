import { ChevronDown, ChevronUp, ShieldAlert, Sparkles } from 'lucide-react';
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

const VERDICT_STYLE: Record<string, string> = {
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  violet: 'bg-violet-500/15 text-violet-300 border-violet-500/40',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  sky: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  slate: 'bg-slate-800 text-slate-300 border-slate-700'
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
    <div className="space-y-3 text-xs">
      {!current || !analysis ? (
        <div className="rounded-xl bg-[#131a26] border border-[#233047] p-4 text-center space-y-2">
          <Sparkles className="w-6 h-6 text-emerald-400 mx-auto" />
          <div className="font-semibold text-white">Detecção automática ligada</div>
          <p className="text-slate-400 leading-relaxed">
            Basta <strong>clicar e abrir qualquer Pokémon</strong> na sua Equipe, Depot, Coleção ou
            Mercado dentro do jogo — a análise e o veredito aparecem aqui na hora, sem colar nada.
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-xl bg-[#131a26] border border-[#233047] p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-white flex items-center gap-1.5">
                  {current.isShiny && <span>✨</span>}
                  <span>{current.species}</span>
                  <span className="text-xs font-mono text-slate-400">Nv {current.level}</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap gap-1.5">
                  {current.types.map((t) => (
                    <span
                      key={t}
                      className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 text-[10px]"
                    >
                      {ALL_TYPES.find((m) => m.id === t)?.labelPt ?? t}
                    </span>
                  ))}
                  {current.zMove && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">
                      Z-Move {current.zMove.category}:{current.zMove.type}
                    </span>
                  )}
                  {current.hasAoE && (
                    <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 text-[10px]">
                      TM AoE
                    </span>
                  )}
                </div>
              </div>

              <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-200 font-mono text-[11px]">
                ×{analysis.multiplier}
              </span>
            </div>

            <div
              className={`rounded-lg border px-3 py-2 font-semibold text-xs ${
                VERDICT_STYLE[analysis.verdictColor]
              }`}
            >
              Veredito: {analysis.verdictLabel}
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-center">
              <div className="rounded-lg bg-[#0b0f17] p-1.5 border border-slate-800">
                <div className="text-[10px] text-slate-400">Potência</div>
                <div className="font-bold text-white">P{current.potency}</div>
              </div>
              <div className="rounded-lg bg-[#0b0f17] p-1.5 border border-slate-800">
                <div className="text-[10px] text-slate-400">Qualidade</div>
                <div className="font-bold text-white">
                  {current.quality.toFixed(2)}
                </div>
                <div className="text-[9px] text-slate-400">{analysis.qualityLabel}</div>
              </div>
              <div className="rounded-lg bg-[#0b0f17] p-1.5 border border-slate-800">
                <div className="text-[10px] text-slate-400">IV Total</div>
                <div className="font-bold text-white">{current.ivTotal}/192</div>
                <div className="text-[9px] text-slate-400">{analysis.ivPct}%</div>
              </div>
              <div className="rounded-lg bg-[#0b0f17] p-1.5 border border-slate-800">
                <div className="text-[10px] text-slate-400">Nota</div>
                <div className="font-bold text-white">
                  {current.noteLabel ?? (current.note !== null && current.note !== undefined ? current.note.toFixed(2) : '—')}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-[11px] text-slate-300">
              {analysis.reasons.map((r, i) => (
                <div key={i} className="leading-snug">
                  • {r}
                </div>
              ))}
            </div>

            {analysis.warnings.length > 0 && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2 space-y-1 text-[11px] text-amber-200">
                {analysis.warnings.map((w, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            {analysis.speedInfo && (
              <div className="rounded-lg bg-[#0b0f17] border border-slate-800 p-2 text-[11px] text-slate-300 flex items-center justify-between">
                <span>Recarga (IV SPD {current.ivs?.speed}):</span>
                <span className="font-mono text-sky-300">
                  Investida {analysis.speedInfo.investidaSec}s · Golpe 600 em{' '}
                  {analysis.speedInfo.move600CooldownSec}s
                </span>
              </div>
            )}

            {analysis.marketEligible && (
              <div className="rounded-lg bg-[#0b0f17] border border-slate-800 p-2 space-y-1.5 text-[11px]">
                <div className="font-semibold text-slate-200">
                  Simulador líquido de venda ({analysis.marketCurrencyRule === 'GEMAS_ONLY' ? 'Somente Gemas' : 'Gemas ou Coins'})
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-slate-400">Gemas:</label>
                  <input
                    type="number"
                    min={1}
                    value={gemPrice}
                    onChange={(e) => setGemPrice(Number(e.target.value) || 0)}
                    className="w-20 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-white font-mono"
                  />
                  <span className="text-emerald-300 font-mono">
                    Líquido: {gemPreview.netGems.toLocaleString('pt-BR')} ({gemPreview.effectiveRatePct}% taxa)
                  </span>
                </div>
                {analysis.marketCurrencyRule === 'COINS_OR_GEMAS' && (
                  <div className="flex items-center gap-2">
                    <label className="text-slate-400">Coins:</label>
                    <input
                      type="number"
                      min={1}
                      value={coinPrice}
                      onChange={(e) => setCoinPrice(Number(e.target.value) || 0)}
                      className="w-24 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-white font-mono"
                    />
                    <span className="text-amber-300 font-mono">
                      Líquido: {coinPreview.netCoins.toLocaleString('pt-BR')} (-15%)
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {account.pokemonHistory.length > 1 && (
            <div className="rounded-xl bg-[#131a26] border border-[#233047] p-3 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400">
                Abertos recentemente nesta sessão
              </div>
              <div className="flex flex-wrap gap-1.5">
                {account.pokemonHistory.map((item, idx) => (
                  <button
                    key={`${item.species}-${item.detectedAt}-${idx}`}
                    onClick={() => onSelectFromHistory(item)}
                    className="px-2 py-1 rounded-md bg-[#0b0f17] hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-200 cursor-pointer"
                  >
                    {item.isShiny ? '✨ ' : ''}
                    {item.species} P{item.potency}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div className="rounded-xl bg-[#131a26] border border-[#233047] overflow-hidden">
        <button
          onClick={() => setShowSimulator((s) => !s)}
          className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-medium text-slate-300 hover:bg-slate-800/50 cursor-pointer"
        >
          <span>Simular / Testar valores manualmente</span>
          {showSimulator ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showSimulator && (
          <div className="p-3 pt-1 border-t border-slate-800 grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <label className="text-slate-400 block mb-0.5">Espécie</label>
              <input
                value={simSpecies}
                onChange={(e) => setSimSpecies(e.target.value)}
                className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2 py-1 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-0.5">Tipo</label>
              <select
                value={simType}
                onChange={(e) => setSimType(e.target.value as PokemonType)}
                className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2 py-1 text-white"
              >
                {ALL_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.labelPt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-0.5">Nível</label>
              <input
                type="number"
                value={simLevel}
                onChange={(e) => setSimLevel(Number(e.target.value) || 1)}
                className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2 py-1 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-0.5">Potência</label>
              <select
                value={simPotency}
                onChange={(e) => setSimPotency(Number(e.target.value) as PotencyTier)}
                className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2 py-1 text-white"
              >
                {[1, 2, 3, 4, 5].map((p) => (
                  <option key={p} value={p}>
                    P{p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-0.5">Qualidade</label>
              <input
                type="number"
                step="0.01"
                value={simQuality}
                onChange={(e) => setSimQuality(Number(e.target.value) || 1)}
                className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2 py-1 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-0.5">IV Total (6–192)</label>
              <input
                type="number"
                value={simIvTotal}
                onChange={(e) => setSimIvTotal(Number(e.target.value) || 6)}
                className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2 py-1 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-0.5">Nota (N=)</label>
              <input
                value={simNote}
                onChange={(e) => setSimNote(e.target.value)}
                disabled={simLegendary}
                className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2 py-1 text-white disabled:opacity-50"
              />
            </div>
            <div className="flex items-end gap-3 pb-1">
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simShiny}
                  onChange={(e) => setSimShiny(e.target.checked)}
                />
                Shiny
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simLegendary}
                  onChange={(e) => setSimLegendary(e.target.checked)}
                />
                Lendário
              </label>
            </div>
            <button
              onClick={handleSimulate}
              className="col-span-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
            >
              Analisar simulação
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
