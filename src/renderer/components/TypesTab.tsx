import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { AccountRuntimeState, PokemonType } from '../../core/types';
import {
  ALL_TYPES,
  amplifyHuntEffectiveness,
  getBaseEffectiveness,
  recommendHuntMatchups
} from '../../core/wiki/types';

interface TypesTabProps {
  account: AccountRuntimeState;
  novatoMedianLevel: number;
  onUpdateTypes: (types: PokemonType[]) => void;
}

export function TypesTab({ account, novatoMedianLevel, onUpdateTypes }: TypesTabProps) {
  const [manualSeasonal, setManualSeasonal] = useState<PokemonType | ''>('');
  const trainerLevel = account.telemetry.trainerLevel ?? account.config.manualLevel;
  const activeTypes =
    account.config.activePokemonTypes.length > 0 ? account.config.activePokemonTypes : (['FIRE'] as PokemonType[]);
  const seasonalType = (manualSeasonal || account.telemetry.seasonalType || null) as PokemonType | null;

  const rec = recommendHuntMatchups(activeTypes, seasonalType, trainerLevel, novatoMedianLevel);

  const toggleType = (t: PokemonType) => {
    if (activeTypes.includes(t)) {
      if (activeTypes.length === 1) return;
      onUpdateTypes(activeTypes.filter((x) => x !== t));
    } else if (activeTypes.length < 2) {
      onUpdateTypes([...activeTypes, t]);
    } else {
      onUpdateTypes([activeTypes[1], t]);
    }
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="rounded-xl bg-[#131a26] border border-[#233047] p-3 space-y-2">
        <div className="font-semibold text-white">Tipo(s) do seu Pokémon ativo (máx. 2)</div>
        <div className="flex flex-wrap gap-1">
          {ALL_TYPES.map((t) => {
            const active = activeTypes.includes(t.id);
            return (
              <button
                key={t.id}
                onClick={() => toggleType(t.id)}
                className={`px-2 py-1 rounded text-[10px] font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50'
                    : 'bg-[#0b0f17] text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {t.labelPt}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl bg-[#131a26] border border-[#233047] p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-white">Dia Sazonal (vira às 18:00 BRT)</span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 ${
              rec.hasNovatoShield
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            <ShieldCheck className="w-3 h-3" />
            {rec.hasNovatoShield ? `Shield Novato ON (<${novatoMedianLevel})` : 'Sem Shield'}
          </span>
        </div>

        <select
          value={seasonalType ?? ''}
          onChange={(e) => setManualSeasonal((e.target.value as PokemonType) || '')}
          className="w-full bg-[#0b0f17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200"
        >
          <option value="">Selecionar Dia Sazonal...</option>
          {ALL_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.seasonalDay} ({t.labelPt})
            </option>
          ))}
        </select>

        {rec.seasonalBonus && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-2 text-[11px] text-emerald-200">
            {rec.seasonalBonus}
          </div>
        )}
        {rec.seasonalWarning && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-2 text-[11px] text-rose-200 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{rec.seasonalWarning}</span>
          </div>
        )}
      </div>

      <div className="rounded-xl bg-[#131a26] border border-[#233047] p-3 space-y-2.5">
        <div className="font-semibold text-white">Efetividade na Hunt (amplificada ×1,5)</div>

        <div>
          <div className="text-[11px] text-emerald-300 font-semibold mb-1">
            Alvos fortes (×2,5 · duplo tipo ×5,5)
          </div>
          <div className="flex flex-wrap gap-1">
            {rec.strongTargets.map((targetId) => {
              const meta = ALL_TYPES.find((m) => m.id === targetId);
              return (
                <span
                  key={targetId}
                  className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-[11px]"
                >
                  {meta?.labelPt}
                </span>
              );
            })}
          </div>
        </div>

        <div>
          <div className="text-[11px] text-rose-300 font-semibold mb-1">
            Evite caçar (×0,333 · ×0,167 · ×0)
          </div>
          <div className="flex flex-wrap gap-1">
            {rec.avoidTargets.map((targetId) => {
              const meta = ALL_TYPES.find((m) => m.id === targetId);
              const best = Math.max(
                ...activeTypes.map((atk) =>
                  amplifyHuntEffectiveness(getBaseEffectiveness(atk, [targetId]))
                )
              );
              return (
                <span
                  key={targetId}
                  className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-200 text-[11px]"
                >
                  {meta?.labelPt} (×{best})
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
