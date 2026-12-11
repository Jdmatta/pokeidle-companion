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
          <h3 className="text-xs font-medium text-ink">Tipo do seu Pokémon ativo</h3>
          <span className="text-[11px] text-subtle">1 ou 2 tipos</span>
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
                    ? 'btn-cta border-transparent shadow-xs'
                    : 'bg-surface text-ink border-soft hover-chip'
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
          <label htmlFor="seasonal-day-select" className="text-xs font-medium text-ink">
            Dia Sazonal (18:00 BRT)
          </label>
          <span
            className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium"
            style={
              rec.hasNovatoShield
                ? { backgroundColor: 'var(--color-sun)', color: '#161615' }
                : { backgroundColor: 'var(--color-chip)', color: 'var(--color-muted)' }
            }
          >
            <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
            {rec.hasNovatoShield ? `Shield (<${novatoMedianLevel})` : 'Sem Shield'}
          </span>
        </div>

        <select
          id="seasonal-day-select"
          value={seasonalType ?? ''}
          onChange={(e) => setManualSeasonal((e.target.value as PokemonType) || '')}
          className="w-full bg-surface border border-soft rounded-xl px-3 py-2 text-xs text-ink"
        >
          <option value="">Selecionar Dia Sazonal...</option>
          {ALL_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.seasonalDay} · {t.labelPt}
            </option>
          ))}
        </select>

        {rec.seasonalBonus && (
          <div
            className="rounded-xl px-3 py-2 text-[11px] leading-relaxed"
            style={{
              backgroundColor: 'var(--color-sage-soft)',
              color: 'var(--color-sage-ink)'
            }}
          >
            {rec.seasonalBonus}
          </div>
        )}

        {rec.seasonalWarning && (
          <div
            className="rounded-xl border px-3 py-2 text-[11px] flex items-start gap-2 leading-relaxed"
            style={{
              backgroundColor: 'var(--color-poke-soft)',
              borderColor: 'var(--color-poke)',
              color: 'var(--color-poke-ink)'
            }}
          >
            <AlertCircle
              className="w-3.5 h-3.5 shrink-0 mt-0.5"
              style={{ color: 'var(--color-poke)' }}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{rec.seasonalWarning}</span>
          </div>
        )}
      </section>

      {/* Matchups */}
      <section className="divide-y divide-[var(--color-rule)] border-t border-b border-rule">
        <div className="py-3.5 space-y-2">
          <div className="text-[11px] font-medium" style={{ color: 'var(--color-sage-ink)' }}>
            Caçar aqui (×2,5 · duplo tipo ×5,5)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rec.strongTargets.map((targetId) => {
              const meta = ALL_TYPES.find((m) => m.id === targetId);
              const color = meta?.color ?? '#166534';
              return (
                <span
                  key={targetId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-wash border border-soft text-[11px] font-medium text-ink"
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
          <div className="text-[11px] font-medium" style={{ color: 'var(--color-poke)' }}>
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
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px]"
                  style={{
                    backgroundColor: 'var(--color-poke-soft)',
                    color: 'var(--color-poke-ink)'
                  }}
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
