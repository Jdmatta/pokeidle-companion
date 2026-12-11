import {
  Clock,
  ExternalLink,
  Link2,
  MonitorPlay,
  Radio,
  Search,
  Star,
  Tv,
  Users,
  Volume2,
  VolumeX
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  AccountRuntimeState,
  LiveBonusKind,
  LiveChannelPreference,
  LiveOfficialChannel,
  LivePlatform,
  LiveViewerSettings
} from '../../core/types';
import {
  calculatePointsFarmingPlan,
  EXPIRY_ALERT_WINDOW_MS,
  getActiveLiveBonusSummary,
  LIVE_BONUS_KINDS
} from '../../core/wiki/lives';
import { formatCountdown } from '../../core/wiki/timers';

interface LivePlatformPageProps {
  platform: LivePlatform;
  account: AccountRuntimeState;
  liveViewer: LiveViewerSettings;
  onUpdateLiveViewer: (patch: Partial<LiveViewerSettings>) => void;
  onUpdateChannelPref: (channelKey: string, patch: Partial<LiveChannelPreference>) => void;
  onOpenLiveChannel: (url: string, external: boolean) => void;
  onOpenAccountGame: (accountId: string) => void;
}

const PACKAGES: ReadonlyArray<1 | 3 | 5 | 10> = [1, 3, 5, 10];

export function LivePlatformPage({
  platform,
  account,
  liveViewer,
  onUpdateLiveViewer,
  onUpdateChannelPref,
  onOpenLiveChannel,
  onOpenAccountGame
}: LivePlatformPageProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [query, setQuery] = useState('');
  const [onlyLive, setOnlyLive] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [pointsDraft, setPointsDraft] = useState('');

  // Points planner state
  const [calcKind, setCalcKind] = useState<LiveBonusKind>('xp');
  const [calcHours, setCalcHours] = useState<1 | 3 | 5 | 10>(1);
  const [includeChest, setIncludeChest] = useState(true);
  const [isKickSub, setIsKickSub] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const isTwitch = platform === 'twitch';
  const platformLabel = isTwitch ? 'Twitch' : 'Kick';
  const PlatformIcon = isTwitch ? Tv : Radio;
  const accentBg = isTwitch ? 'var(--color-accent-soft)' : 'var(--color-sage-soft)';
  const accentInk = isTwitch ? 'var(--color-accent-ink)' : 'var(--color-sage-ink)';

  const snapshot = account.telemetry.liveBonuses[platform];
  const summary = getActiveLiveBonusSummary(account.telemetry.liveBonuses, nowMs);
  const prefs = account.config.liveChannelPrefs ?? {};

  const officials = useMemo<LiveOfficialChannel[]>(() => {
    const raw = snapshot?.officials ?? [];
    const normalizedQuery = query.trim().toLowerCase();
    return [...raw]
      .filter((ch) => {
        if (onlyLive && !ch.isLive) return false;
        if (!normalizedQuery) return true;
        return (
          ch.name.toLowerCase().includes(normalizedQuery) ||
          ch.handle.toLowerCase().includes(normalizedQuery)
        );
      })
      .sort((a, b) => {
        const prefA = prefs[`${platform}:${a.handle.toLowerCase()}`];
        const prefB = prefs[`${platform}:${b.handle.toLowerCase()}`];
        return (
          Number(b.isLive) - Number(a.isLive) ||
          Number(b.pointsActive) - Number(a.pointsActive) ||
          Number(Boolean(prefB?.favorite)) - Number(Boolean(prefA?.favorite)) ||
          (prefB?.points ?? 0) - (prefA?.points ?? 0) ||
          b.viewers - a.viewers
        );
      });
  }, [snapshot?.officials, query, onlyLive, prefs, platform]);

  const liveCount = (snapshot?.officials ?? []).filter((c) => c.isLive && c.pointsActive).length;
  const totalOfficials = snapshot?.officials.length ?? 0;

  const totalAnnotatedPoints = useMemo(() => {
    let total = 0;
    for (const [k, v] of Object.entries(prefs)) {
      if (k.startsWith(`${platform}:`) && typeof v.points === 'number') {
        total += v.points;
      }
    }
    return total;
  }, [prefs, platform]);

  const topChannelPoints = useMemo(() => {
    let maxPts = 0;
    for (const [k, v] of Object.entries(prefs)) {
      if (k.startsWith(`${platform}:`) && typeof v.points === 'number' && v.points > maxPts) {
        maxPts = v.points;
      }
    }
    return maxPts;
  }, [prefs, platform]);

  const plan = calculatePointsFarmingPlan({
    platform,
    kind: calcKind,
    packageHours: calcHours,
    includeTwitchChest: includeChest,
    isKickSubscriber: isKickSub
  });

  const commitPointsEdit = (channelKey: string) => {
    const parsed = Math.max(0, Math.min(100_000_000, Math.floor(Number(pointsDraft) || 0)));
    onUpdateChannelPref(channelKey, { points: parsed });
    setEditingKey(null);
  };

  return (
    <div className="h-full overflow-y-auto bg-canvas px-6 py-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Control Header */}
        <section className="pb-4 border-b border-rule space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: accentBg, color: accentInk }}
              >
                <PlatformIcon className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="text-[15px] font-semibold text-ink leading-tight">
                  {platformLabel} · Streamers Oficiais
                </h1>
                <p className="text-[11.5px] text-muted mt-0.5">
                  {liveCount > 0
                    ? `${liveCount} ${liveCount === 1 ? 'canal oficial ao vivo' : 'canais oficiais ao vivo'} com pontos ativos`
                    : totalOfficials > 0
                      ? `${totalOfficials} canais oficiais sincronizados — nenhum ao vivo agora`
                      : 'Sincronize abrindo a conta no jogo para receber a lista oficial via WebSocket.'}
                </p>
              </div>
            </div>

            {/* Account Link Badge */}
            <div className="flex items-center gap-2">
              {snapshot ? (
                snapshot.linked ? (
                  <span className="h-7 px-2.5 rounded-lg bg-wash border border-soft inline-flex items-center gap-1.5 text-[11.5px] text-ink font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                    <Link2 className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                    <span>{snapshot.login || 'Conta vinculada'}</span>
                  </span>
                ) : (
                  <span
                    className="h-7 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: 'var(--color-sun-soft)',
                      borderColor: 'var(--color-sun)',
                      color: 'var(--color-sun-ink)'
                    }}
                  >
                    {platformLabel} não vinculada no painel do jogo
                  </span>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAccountGame(account.config.id)}
                  className="h-7 px-2.5 rounded-lg bg-wash hover-chip border border-soft text-[11px] text-muted hover:text-ink cursor-pointer"
                >
                  Sincronizar em {account.config.name}
                </button>
              )}
            </div>
          </div>

          {/* Player Preferences Row (Compact Window & Audio Mute — 100% legitimate user-controlled viewer) */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11.5px]">
            <div className="flex items-center gap-2">
              <span className="text-subtle">Janela da live</span>
              <div className="inline-flex items-center p-0.5 rounded-lg bg-wash border border-soft">
                <button
                  type="button"
                  aria-pressed={!liveViewer.compactMode}
                  onClick={() => onUpdateLiveViewer({ compactMode: false })}
                  className={`h-6 px-2.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    !liveViewer.compactMode
                      ? 'bg-chip text-ink'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  aria-pressed={liveViewer.compactMode}
                  onClick={() => onUpdateLiveViewer({ compactMode: true })}
                  className={`h-6 px-2.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    liveViewer.compactMode
                      ? 'bg-chip text-ink'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  Compacta (680×430)
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-subtle">Som do player</span>
              <div className="inline-flex items-center p-0.5 rounded-lg bg-wash border border-soft">
                <button
                  type="button"
                  aria-pressed={!liveViewer.muted}
                  onClick={() => onUpdateLiveViewer({ muted: false })}
                  className={`h-6 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    !liveViewer.muted ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  <Volume2 className="w-3 h-3" aria-hidden="true" />
                  <span>Com som</span>
                </button>
                <button
                  type="button"
                  aria-pressed={liveViewer.muted}
                  onClick={() => onUpdateLiveViewer({ muted: true })}
                  className={`h-6 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    liveViewer.muted ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  <VolumeX className="w-3 h-3" aria-hidden="true" />
                  <span>Mudo</span>
                </button>
              </div>
            </div>

            <span className="text-[11px] text-subtle">
              Sessão isolada de <strong className="text-muted font-medium">{account.config.name}</strong> · cada resgate dá 60 min (+15%) e as horas somam.
            </span>
          </div>
        </section>

        {/* 2-Column Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-6 items-start">
          {/* Left Column: Official Channels Hairline List */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[13px] font-semibold text-ink">Canais oficiais</h2>
                <p className="text-[11px] text-subtle">
                  Lista recebida do PokeIdle. Clique nos pontos para anotar seu saldo e ordenar pelos melhores canais.
                </p>
              </div>

              <div className="inline-flex items-center p-0.5 rounded-lg bg-wash border border-soft text-[11px]">
                <button
                  type="button"
                  onClick={() => setOnlyLive(false)}
                  className={`h-6 px-2.5 rounded-md font-medium cursor-pointer transition-colors ${
                    !onlyLive ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  Todos ({totalOfficials})
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyLive(true)}
                  className={`h-6 px-2.5 rounded-md font-medium cursor-pointer transition-colors ${
                    onlyLive ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  Ao vivo ({liveCount})
                </button>
              </div>
            </div>

            {/* Search bar */}
            <div className="relative flex items-center">
              <Search
                className="w-3.5 h-3.5 text-subtle absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Filtrar canal oficial na ${platformLabel}...`}
                aria-label={`Filtrar canal oficial na ${platformLabel}`}
                className="w-full h-9 rounded-lg bg-wash border border-soft pl-8 pr-3 text-[12px] text-ink placeholder:text-subtle focus:outline-none focus:border-[var(--color-accent)]"
              />
            </div>

            {/* Channels list */}
            {officials.length === 0 ? (
              <div className="mat-card p-8 text-center space-y-2">
                <PlatformIcon className="w-6 h-6 text-subtle mx-auto" aria-hidden="true" />
                <div className="text-[13px] font-medium text-ink">
                  {totalOfficials === 0
                    ? 'Nenhum canal sincronizado ainda'
                    : 'Nenhum canal encontrado com este filtro'}
                </div>
                <p className="text-[11.5px] text-muted max-w-sm mx-auto">
                  {totalOfficials === 0
                    ? `Abra a conta ${account.config.name} no jogo para receber a lista oficial da ${platformLabel} em tempo real.`
                    : 'Limpe o filtro ou desative "Ao vivo" para ver toda a lista oficial.'}
                </p>
                {totalOfficials === 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenAccountGame(account.config.id)}
                    className="mt-1 h-8 px-3.5 rounded-lg btn-cta text-[11.5px] font-medium cursor-pointer"
                  >
                    Abrir {account.config.name}
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-surface border border-rule divide-y divide-[var(--color-rule)]">
                {officials.map((ch) => {
                  const key = `${platform}:${ch.handle.toLowerCase()}`;
                  const pref = prefs[key];
                  const isFav = Boolean(pref?.favorite);
                  const pts = pref?.points ?? 0;
                  const isEditing = editingKey === key;

                  return (
                    <div
                      key={key}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-wash/50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onUpdateChannelPref(key, { favorite: !isFav })}
                          aria-label={isFav ? `Desfavoritar ${ch.name}` : `Favoritar ${ch.name}`}
                          title={isFav ? 'Remover dos favoritos' : 'Fixar no topo'}
                          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            isFav ? 'text-amber-400' : 'text-subtle hover:text-ink'
                          }`}
                        >
                          <Star
                            className="w-3.5 h-3.5"
                            fill={isFav ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        </button>

                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            ch.isLive
                              ? isTwitch
                                ? 'bg-[#a855f7]'
                                : 'bg-emerald-500'
                              : 'bg-[var(--color-faint)]'
                          }`}
                          aria-hidden="true"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[12.5px] font-medium text-ink truncate">
                              {ch.name}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-chip text-[10px] text-muted shrink-0">
                              oficial
                            </span>
                            {ch.isLive && ch.pointsActive && (
                              <span
                                className="px-1.5 py-0.2 rounded text-[10px] font-medium shrink-0"
                                style={{ backgroundColor: accentBg, color: accentInk }}
                              >
                                Ao vivo
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-subtle mt-0.5">
                            <span>
                              {ch.isLive ? (
                                <span className="inline-flex items-center gap-1 font-mono-num text-muted">
                                  <Users className="w-3 h-3" aria-hidden="true" />
                                  {ch.viewers.toLocaleString('pt-BR')} assistindo
                                </span>
                              ) : (
                                'Offline'
                              )}
                            </span>
                            <span>·</span>
                            <span>{ch.pointsActive ? 'Pontos ativos' : 'Em breve'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right side: Editable Annotated Points + Assistir */}
                      <div className="flex items-center gap-2 shrink-0">
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              commitPointsEdit(key);
                            }}
                            className="flex items-center gap-1"
                          >
                            <input
                              type="number"
                              min={0}
                              max={100000000}
                              autoFocus
                              value={pointsDraft}
                              onChange={(e) => setPointsDraft(e.target.value)}
                              onBlur={() => commitPointsEdit(key)}
                              aria-label={`Pontos anotados em ${ch.name}`}
                              className="w-24 h-7 rounded-md bg-wash border border-[var(--color-accent)] px-2 text-right font-mono-num text-[11.5px] text-ink focus:outline-none"
                            />
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingKey(key);
                              setPointsDraft(String(pts));
                            }}
                            title="Clique para anotar quantos pontos você tem neste canal"
                            className="h-7 px-2 rounded-md hover:bg-chip text-right font-mono-num text-[11.5px] text-muted hover:text-ink transition-colors cursor-pointer"
                          >
                            {pts.toLocaleString('pt-BR')} pontos
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenLiveChannel(ch.url, false)}
                          title={`Abrir ${ch.name} na sessão isolada de ${account.config.name}`}
                          className="h-7 px-2.5 rounded-lg btn-cta text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MonitorPlay className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Assistir</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenLiveChannel(ch.url, true)}
                          aria-label={`Abrir ${ch.name} no navegador padrão`}
                          title="Abrir no navegador padrão"
                          className="w-7 h-7 rounded-lg bg-wash hover-chip border border-soft flex items-center justify-center text-muted hover:text-ink cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Column: Active Bonuses + Points Summary + Package Planner */}
          <aside className="space-y-4">
            {/* Summary Metrics Card (inspired by reference "Hoje") */}
            <section className="mat-card p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[12.5px] font-semibold text-ink">Resumo {platformLabel}</h2>
                <span
                  className="font-mono-num text-[11px] font-medium px-2 py-0.5 rounded-md"
                  style={
                    summary.activeCount > 0
                      ? { backgroundColor: 'var(--color-sage-soft)', color: 'var(--color-sage-ink)' }
                      : { backgroundColor: 'var(--color-chip)', color: 'var(--color-muted)' }
                  }
                >
                  XP total ×{summary.multipliers.xp.toFixed(2).replace('.', ',')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="inner-sheet rounded-xl p-3">
                  <div className="text-[10.5px] text-subtle">Pontos anotados</div>
                  <div className="font-mono-num text-[18px] font-semibold text-ink mt-0.5">
                    {totalAnnotatedPoints.toLocaleString('pt-BR')}
                  </div>
                </div>
                <div className="inner-sheet rounded-xl p-3">
                  <div className="text-[10.5px] text-subtle">Lives oficiais agora</div>
                  <div className="font-mono-num text-[18px] font-semibold text-ink mt-0.5">
                    {liveCount}
                  </div>
                </div>
              </div>

              {/* 3 Official Bonus Timers */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-subtle">
                  <span>Bônus ativos (alerta em 15m)</span>
                  <span>+15% / resgate</span>
                </div>

                <div className="inner-sheet rounded-xl divide-y divide-[var(--color-rule)]">
                  {LIVE_BONUS_KINDS.map(({ kind, label }) => {
                    const expiresAt = snapshot?.bonusExpiresAt[kind] ?? 0;
                    const remainingMs = Math.max(0, expiresAt - nowMs);
                    const isActive = remainingMs > 0;
                    const isUrgent = isActive && remainingMs <= EXPIRY_ALERT_WINDOW_MS;
                    const cost =
                      snapshot?.rewardCosts[kind] ??
                      (kind === 'xp' ? (isTwitch ? 300 : 200) : kind === 'captura' ? 500 : 1000);

                    return (
                      <div
                        key={kind}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-[11.5px]"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isUrgent
                                ? 'bg-red-500 animate-pulse'
                                : isActive
                                  ? 'bg-emerald-500'
                                  : 'bg-[var(--color-faint)]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="text-ink font-medium">+15% {label}</span>
                        </div>

                        <span
                          className="font-mono-num text-[11.5px] font-medium"
                          style={{
                            color: isUrgent
                              ? 'var(--color-poke)'
                              : isActive
                                ? 'var(--color-sage-ink)'
                                : 'var(--color-subtle)'
                          }}
                        >
                          {isActive ? formatCountdown(remainingMs) : `${cost} pts/h`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Points Package Planner */}
            <section className="mat-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[12.5px] font-semibold text-ink">Planejador de Resgate</h2>
                {isTwitch ? (
                  <button
                    type="button"
                    aria-pressed={includeChest}
                    onClick={() => setIncludeChest((v) => !v)}
                    className={`h-6 px-2 rounded-md text-[10.5px] font-medium border cursor-pointer transition-colors ${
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
                    className={`h-6 px-2 rounded-md text-[10.5px] font-medium border cursor-pointer transition-colors ${
                      isKickSub
                        ? 'btn-cta border-transparent'
                        : 'bg-surface text-muted border-soft hover:text-ink'
                    }`}
                  >
                    Assinante ×2
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {LIVE_BONUS_KINDS.map(({ kind, label }) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setCalcKind(kind)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                      calcKind === kind
                        ? 'btn-cta border-transparent'
                        : 'bg-surface text-muted border-soft hover:text-ink'
                    }`}
                  >
                    +15% {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-surface border border-soft">
                {PACKAGES.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setCalcHours(h)}
                    className={`h-6 rounded-md font-mono-num text-[11px] font-medium cursor-pointer transition-colors ${
                      calcHours === h ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {h}h
                  </button>
                ))}
              </div>

              <div className="inner-sheet rounded-xl p-3 space-y-2 text-[11.5px]">
                <div className="flex justify-between">
                  <span className="text-subtle">Custo do pacote ({calcHours}h)</span>
                  <span className="font-mono-num font-semibold text-ink">
                    {plan.totalPointsNeeded.toLocaleString('pt-BR')} pts
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-subtle">Ritmo assistindo</span>
                  <span className="font-mono-num text-muted">{plan.pointsPerHour} pts/h</span>
                </div>
                {topChannelPoints > 0 && (
                  <div className="flex justify-between">
                    <span className="text-subtle">Maior saldo anotado</span>
                    <span className="font-mono-num text-ink">
                      {topChannelPoints >= plan.totalPointsNeeded
                        ? 'Pronto p/ resgatar'
                        : `Faltam ${(plan.totalPointsNeeded - topChannelPoints).toLocaleString('pt-BR')} pts`}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-rule">
                  <span className="text-subtle inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    Tempo p/ juntar do zero
                  </span>
                  <span
                    className="font-mono-num font-semibold"
                    style={{ color: accentInk }}
                  >
                    {plan.estimatedMinutes < 60
                      ? `~${plan.estimatedMinutes} min`
                      : `~${plan.estimatedHours.toFixed(1).replace('.', ',')} h`}
                  </span>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
