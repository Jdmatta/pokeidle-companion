import { AlertCircle, ShieldCheck } from 'lucide-react';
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
    <div className="space-y-4 text-xs">
      {/* Elemental Type Picker */}
      <section className="mat-card p-3.5 space-y-2.5">
        <div className="flex items-baseline justify-between">
          <h3 className="text-xs font-medium text-[#161615]">Tipo do seu Pokémon ativo</h3>
          <span className="text-[11px] text-[#8a8a85]">1 ou 2 tipos</span>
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
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all duration-150 cursor-pointer ${
                  active
                    ? 'bg-[#161615] text-white border-[#161615] shadow-xs'
                    : 'bg-white text-[#161615] border-black/[0.07] hover:bg-[#efefeb]'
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

      {/* Seasonal Day */}
      <section className="mat-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="seasonal-day-select" className="text-xs font-medium text-[#161615]">
            Dia Sazonal (18:00 BRT)
          </label>
          <span
            className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium ${
              rec.hasNovatoShield
                ? 'bg-[#f2e97c] text-[#161615]'
                : 'bg-[#efefeb] text-[#666660]'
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
          className="w-full bg-white border border-black/[0.08] rounded-xl px-3 py-2 text-xs text-[#161615]"
        >
          <option value="">Selecionar Dia Sazonal...</option>
          {ALL_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.seasonalDay} · {t.labelPt}
            </option>
          ))}
        </select>

        {rec.seasonalBonus && (
          <div className="rounded-xl bg-[#eaf6ef] px-3 py-2 text-[11px] text-[#166534] leading-relaxed">
            {rec.seasonalBonus}
          </div>
        )}

        {rec.seasonalWarning && (
          <div className="rounded-xl bg-[#fef1ee] border border-[#e3350d]/20 px-3 py-2 text-[11px] text-[#991b1b] flex items-start gap-2 leading-relaxed">
            <AlertCircle
              className="w-3.5 h-3.5 text-[#e3350d] shrink-0 mt-0.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{rec.seasonalWarning}</span>
          </div>
        )}
      </section>

      {/* Matchups */}
      <section className="divide-y divide-[#ebebe7] border-t border-b border-[#ebebe7]">
        <div className="py-3.5 space-y-2">
          <div className="text-[11px] font-medium text-[#166534]">
            Caçar aqui (×2,5 · duplo tipo ×5,5)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rec.strongTargets.map((targetId) => {
              const meta = ALL_TYPES.find((m) => m.id === targetId);
              const color = meta?.color ?? '#166534';
              return (
                <span
                  key={targetId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#f5f5f2] border border-black/[0.06] text-[11px] font-medium text-[#161615]"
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

        <div className="py-3.5 space-y-2">
          <div className="text-[11px] font-medium text-[#c8281d]">
            Evitar na hunt (×0,333 · ×0,167 · ×0)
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
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#fef1ee] text-[#991b1b] text-[11px]"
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
