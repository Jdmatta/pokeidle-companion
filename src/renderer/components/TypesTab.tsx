import { AlertTriangle, ShieldCheck, Swords, Ban } from 'lucide-react';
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
    account.config.activePokemonTypes.length > 0
      ? account.config.activePokemonTypes
      : (['FIRE'] as PokemonType[]);
  const seasonalType = (manualSeasonal || account.telemetry.seasonalType || null) as
    | PokemonType
    | null;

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
    <div className="space-y-3.5 text-xs">
      {/* Elemental Type Picker */}
      <section className="rounded-xl bg-[#131326] border border-white/[0.08] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
            Tipo(s) do Pokémon ativo
          </h3>
          <span className="text-[10px] text-slate-400">selecione 1 ou 2</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ALL_TYPES.map((t) => {
            const active = activeTypes.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleType(t.id)}
                style={
                  active
                    ? {
                        borderColor: t.color,
                        backgroundColor: `${t.color}2b`,
                        boxShadow: `0 0 12px -4px ${t.color}`
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all duration-150 cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'bg-[#0b0b18] text-slate-400 border-white/[0.07] hover:text-slate-200 hover:border-white/20'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: t.color }}
                  aria-hidden="true"
                />
                <span>{t.labelPt}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Seasonal Day Selector */}
      <section className="rounded-xl bg-[#131326] border border-white/[0.08] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="seasonal-day-select"
            className="font-display text-xs font-bold uppercase tracking-wider text-white"
          >
            Dia Sazonal
          </label>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 border ${
              rec.hasNovatoShield
                ? 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                : 'bg-white/[0.05] text-slate-400 border-white/[0.08]'
            }`}
          >
            <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
            {rec.hasNovatoShield ? `Shield (<${novatoMedianLevel})` : 'Sem Shield'}
          </span>
        </div>

        <select
          id="seasonal-day-select"
          value={seasonalType ?? ''}
          onChange={(e) => setManualSeasonal((e.target.value as PokemonType) || '')}
          className="w-full bg-[#0b0b18] border border-white/[0.12] rounded-lg px-3 py-2 text-xs text-slate-100 focus:border-violet-400"
        >
          <option value="">Escolher Dia Sazonal (vira 18:00 BRT)...</option>
          {ALL_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.seasonalDay} · {t.labelPt}
            </option>
          ))}
        </select>

        {rec.seasonalBonus && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/30 p-2.5 text-[11px] text-emerald-100 leading-relaxed">
            {rec.seasonalBonus}
          </div>
        )}

        {rec.seasonalWarning && (
          <div className="rounded-lg bg-rose-500/15 border border-rose-400/40 p-2.5 text-[11px] text-rose-100 flex items-start gap-2 leading-relaxed">
            <AlertTriangle
              className="w-4 h-4 text-rose-400 shrink-0 mt-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>{rec.seasonalWarning}</span>
          </div>
        )}
      </section>

      {/* Matchup Recommendations */}
      <section className="rounded-xl bg-[#131326] border border-white/[0.08] p-3.5 space-y-3">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
            <Swords className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Caçar aqui (×2,5 · duplo tipo ×5,5)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rec.strongTargets.map((targetId) => {
              const meta = ALL_TYPES.find((m) => m.id === targetId);
              const color = meta?.color ?? '#10b981';
              return (
                <span
                  key={targetId}
                  style={{ borderColor: `${color}55`, backgroundColor: `${color}1f` }}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-medium text-white"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  {meta?.labelPt}
                </span>
              );
            })}
          </div>
        </div>

        <div className="pt-2.5 border-t border-white/[0.06] space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-300">
            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Evitar na hunt (×0,333 · ×0,167 · ×0)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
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
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-rose-200 text-[11px]"
                >
                  <span>{meta?.labelPt}</span>
                  <span className="font-mono-num text-[10px] opacity-80">×{best}</span>
                </span>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
