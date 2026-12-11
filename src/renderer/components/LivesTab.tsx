import {
  Clock,
  ExternalLink,
  Link2,
  MonitorPlay,
  Radio,
  Tv,
  Users
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AccountRuntimeState,
  LiveBonusKind,
  LiveOfficialChannel,
  LivePlatform,
  LivePlatformSnapshot
} from '../../core/types';
import {
  calculatePointsFarmingPlan,
  EXPIRY_ALERT_WINDOW_MS,
  getActiveLiveBonusSummary,
  LIVE_BONUS_KINDS
} from '../../core/wiki/lives';
import { formatCountdown } from '../../core/wiki/timers';

interface LivesTabProps {
  account: AccountRuntimeState;
  onOpenLiveChannel: (url: string, external: boolean) => void;
}

const PACKAGES: ReadonlyArray<1 | 3 | 5 | 10> = [1, 3, 5, 10];

function PlatformBonusCard({
  label,
  accentBg,
  accentInk,
  data,
  nowMs
}: {
  label: string;
  accentBg: string;
  accentInk: string;
  data: LivePlatformSnapshot | null;
  nowMs: number;
}) {
  return (
    <div className="inner-sheet rounded-2xl p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
          style={{ backgroundColor: accentBg, color: accentInk }}
        >
          <Tv className="w-3 h-3" aria-hidden="true" />
          {label}
        </span>

        {data ? (
          data.linked ? (
            <span className="inline-flex items-center gap-1 text-[10.5px] text-ink font-medium truncate max-w-[165px]">
              <Link2 className="w-3 h-3 text-emerald-500 shrink-0" aria-hidden="true" />
              <span className="truncate">{data.login || 'Vinculada'}</span>
            </span>
          ) : (
            <span className="text-[10.5px] text-subtle">Não vinculada no jogo</span>
          )
        ) : (
          <span className="text-[10.5px] text-subtle">Aguardando WS...</span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-center">
        {LIVE_BONUS_KINDS.map(({ kind, label: kindLabel }) => {
          const expiresAt = data?.bonusExpiresAt[kind] ?? 0;
          const remainingMs = Math.max(0, expiresAt - nowMs);
          const isActive = remainingMs > 0;
          const isUrgent = isActive && remainingMs <= EXPIRY_ALERT_WINDOW_MS;
          const cost = data?.rewardCosts[kind] ?? (kind === 'xp' ? (label === 'Kick' ? 200 : 300) : kind === 'captura' ? 500 : 1000);

          return (
            <div
              key={kind}
              className="rounded-xl px-2 py-1.5 border border-soft"
              style={
                isUrgent
                  ? { backgroundColor: 'var(--color-poke-soft)', borderColor: 'var(--color-poke)' }
                  : isActive
                    ? { backgroundColor: 'var(--color-sage-soft)' }
                    : { backgroundColor: 'var(--color-wash)' }
              }
            >
              <div className="text-[10px] text-subtle font-medium">
                +15% {kindLabel}
              </div>
              <div
                className="font-mono-num text-[11px] font-semibold mt-0.5"
                style={{
                  color: isUrgent
                    ? 'var(--color-poke)'
                    : isActive
                      ? 'var(--color-sage-ink)'
                      : 'var(--color-muted)'
                }}
              >
                {isActive ? formatCountdown(remainingMs) : `${cost} pts`}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LivesTab({ account, onOpenLiveChannel }: LivesTabProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [platformFilter, setPlatformFilter] = useState<'all' | LivePlatform>('all');

  // Points planner state
  const [calcPlatform, setCalcPlatform] = useState<LivePlatform>('twitch');
  const [calcKind, setCalcKind] = useState<LiveBonusKind>('xp');
  const [calcHours, setCalcHours] = useState<1 | 3 | 5 | 10>(1);
  const [includeChest, setIncludeChest] = useState(true);
  const [isKickSub, setIsKickSub] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const liveBonuses = account.telemetry.liveBonuses;
  const summary = getActiveLiveBonusSummary(liveBonuses, nowMs);

  const allOfficials: LiveOfficialChannel[] = [
    ...(liveBonuses.twitch?.officials ?? []),
    ...(liveBonuses.kick?.officials ?? [])
  ]
    .filter((c) => platformFilter === 'all' || c.platform === platformFilter)
    .sort(
      (a, b) =>
        Number(b.isLive) - Number(a.isLive) ||
        Number(b.pointsActive) - Number(a.pointsActive) ||
        b.viewers - a.viewers
    );

  const liveNow = allOfficials.filter((c) => c.isLive);
  const visibleChannels = liveNow.length > 0 ? liveNow : allOfficials.slice(0, 8);

  const plan = calculatePointsFarmingPlan({
    platform: calcPlatform,
    kind: calcKind,
    packageHours: calcHours,
    includeTwitchChest: includeChest,
    isKickSubscriber: isKickSub
  });

  return (
    <div className="space-y-4 text-xs">
      {/* 01 · Active Bonuses (Twitch & Kick) */}
      <section className="mat-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-ink flex items-center gap-1.5">
            <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-chip text-muted">
              01
            </span>
            Bônus de Live (alerta em 15m)
          </span>
          <span
            className="font-mono-num text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
            style={
              summary.activeCount > 0
                ? { backgroundColor: 'var(--color-sage-soft)', color: 'var(--color-sage-ink)' }
                : { backgroundColor: 'var(--color-chip)', color: 'var(--color-muted)' }
            }
          >
            XP ×{summary.multipliers.xp.toFixed(2).replace('.', ',')}
          </span>
        </div>

        <PlatformBonusCard
          label="Twitch"
          accentBg="var(--color-lilac)"
          accentInk="var(--color-lilac-ink)"
          data={liveBonuses.twitch}
          nowMs={nowMs}
        />

        <PlatformBonusCard
          label="Kick"
          accentBg="var(--color-sage-soft)"
          accentInk="var(--color-sage-ink)"
          data={liveBonuses.kick}
          nowMs={nowMs}
        />

        <p className="text-[10.5px] text-muted leading-snug px-0.5">
          Os bônus da Twitch e da Kick se multiplicam entre si (+15% × +15% = ×1,3225). O botão
          abaixo abre a live na sessão isolada desta conta para manter logins separados.
        </p>
      </section>

      {/* 02 · Official Streamers Live Radar */}
      <section className="mat-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-ink flex items-center gap-1.5">
            <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-chip text-muted">
              02
            </span>
            Streamers Oficiais ({liveNow.length} ao vivo)
          </span>

          <div className="flex items-center gap-0.5 bg-chip rounded-full p-0.5">
            {(
              [
                ['all', 'Todas'],
                ['twitch', 'Twitch'],
                ['kick', 'Kick']
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPlatformFilter(id)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${
                  platformFilter === id ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {visibleChannels.length === 0 ? (
          <div className="inner-sheet rounded-2xl p-4 text-center space-y-1.5">
            <Radio className="w-5 h-5 text-subtle mx-auto" aria-hidden="true" />
            <div className="text-xs font-medium text-ink">
              Aguardando lista de canais oficiais
            </div>
            <p className="text-[11px] text-muted leading-relaxed">
              Entre no jogo (aba da conta) para sincronizar os canais oficiais da Twitch e da Kick
              pelo WebSocket do servidor.
            </p>
          </div>
        ) : (
          <div className="inner-sheet rounded-2xl divide-y divide-[var(--color-rule)] max-h-60 overflow-y-auto">
            {visibleChannels.map((ch) => (
              <div
                key={`${ch.platform}-${ch.handle}`}
                className="px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        ch.isLive ? 'bg-emerald-500 animate-pulse' : 'bg-[var(--color-faint)]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-ink truncate">{ch.name}</span>
                    <span
                      className="text-[9.5px] px-1.5 py-0.2 rounded-full font-medium shrink-0"
                      style={
                        ch.platform === 'twitch'
                          ? { backgroundColor: 'var(--color-lilac)', color: 'var(--color-lilac-ink)' }
                          : { backgroundColor: 'var(--color-sage-soft)', color: 'var(--color-sage-ink)' }
                      }
                    >
                      {ch.platform === 'twitch' ? 'Twitch' : 'Kick'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-subtle">
                    <span>{ch.pointsActive ? 'Pontos ativos' : 'Em breve'}</span>
                    {ch.isLive && (
                      <span className="inline-flex items-center gap-0.5 font-mono-num text-muted">
                        <Users className="w-2.5 h-2.5" aria-hidden="true" />
                        {ch.viewers.toLocaleString('pt-BR')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenLiveChannel(ch.url, false)}
                    title={`Abrir live na sessão isolada de ${account.config.name}`}
                    className="h-7 px-2.5 rounded-full btn-cta text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MonitorPlay className="w-3 h-3" aria-hidden="true" />
                    <span>Assistir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLiveChannel(ch.url, true)}
                    aria-label={`Abrir ${ch.name} no navegador padrão`}
                    title="Abrir no navegador padrão"
                    className="w-7 h-7 rounded-full bg-wash hover-chip border border-soft flex items-center justify-center text-muted hover:text-ink cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 03 · Channel Points & Package Planner */}
      <section className="mat-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-ink flex items-center gap-1.5">
            <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-chip text-muted">
              03
            </span>
            Planejador de Pontos
          </span>
          <div className="flex items-center gap-0.5 bg-chip rounded-full p-0.5">
            {(['twitch', 'kick'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setCalcPlatform(p)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${
                  calcPlatform === p ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
                }`}
              >
                {p === 'twitch' ? 'Twitch' : 'Kick'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {LIVE_BONUS_KINDS.map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              onClick={() => setCalcKind(kind)}
              className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium border cursor-pointer transition-colors ${
                calcKind === kind
                  ? 'btn-cta border-transparent'
                  : 'bg-surface text-muted border-soft hover:text-ink'
              }`}
            >
              +15% {label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {PACKAGES.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setCalcHours(h)}
                className={`px-2 py-0.5 rounded-full font-mono-num text-[10.5px] font-medium border cursor-pointer transition-colors ${
                  calcHours === h
                    ? 'btn-cta border-transparent'
                    : 'bg-surface text-muted border-soft hover:text-ink'
                }`}
              >
                {h}h
              </button>
            ))}
          </div>

          {calcPlatform === 'twitch' ? (
            <button
              type="button"
              aria-pressed={includeChest}
              onClick={() => setIncludeChest((v) => !v)}
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium border cursor-pointer transition-colors ${
                includeChest
                  ? 'btn-cta border-transparent'
                  : 'bg-surface text-muted border-soft hover:text-ink'
              }`}
            >
              Baú +50/15m
            </button>
          ) : (
            <button
              type="button"
              aria-pressed={isKickSub}
              onClick={() => setIsKickSub((v) => !v)}
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium border cursor-pointer transition-colors ${
                isKickSub
                  ? 'btn-cta border-transparent'
                  : 'bg-surface text-muted border-soft hover:text-ink'
              }`}
            >
              Assinante ×2
            </button>
          )}
        </div>

        <div className="inner-sheet rounded-2xl p-3 space-y-1.5 text-[11px]">
          <div className="flex justify-between">
            <span className="text-subtle">Custo do pacote ({calcHours}h)</span>
            <span className="font-mono-num font-semibold text-ink">
              {plan.totalPointsNeeded.toLocaleString('pt-BR')} pontos
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-subtle">Ritmo estimado assistindo</span>
            <span className="font-mono-num text-muted">{plan.pointsPerHour} pts/h</span>
          </div>
          <div className="flex justify-between pt-1 border-t border-rule">
            <span className="text-subtle inline-flex items-center gap-1">
              <Clock className="w-3 h-3" aria-hidden="true" />
              Tempo de live p/ juntar
            </span>
            <span
              className="font-mono-num font-semibold"
              style={{ color: 'var(--color-poke)' }}
            >
              {plan.estimatedMinutes < 60
                ? `~${plan.estimatedMinutes} min`
                : `~${plan.estimatedHours.toFixed(1).replace('.', ',')} h`}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
