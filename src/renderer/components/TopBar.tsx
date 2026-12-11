import {
  ArrowDownToLine,
  LayoutGrid,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  X
} from 'lucide-react';
import {
  AccountRuntimeState,
  MAX_ACCOUNTS,
  ShellLayout,
  ThemeMode,
  UpdateState
} from '../../core/types';
import { generateLiveCoach } from '../../core/wiki/coach';
import { analyzePokemon } from '../../core/wiki/pokemon';
import { PokeOrb } from './PokeOrb';

interface TopBarProps {
  accounts: AccountRuntimeState[];
  layout: ShellLayout;
  theme: ThemeMode;
  update: UpdateState;
  novatoMedianLevel: number;
  onSelectTab: (tab: 'dashboard' | string) => void;
  onAddAccount: () => void;
  onToggleDrawer: () => void;
  onToggleTheme: () => void;
  onApplyUpdate: () => void;
  onDeferUpdate: () => void;
  onOpenPokemonTab: () => void;
  onReloadActive: () => void;
  onOpenSettings: () => void;
}

function statusDotClass(status: AccountRuntimeState['status']): string {
  switch (status) {
    case 'hunting':
      return 'bg-emerald-500';
    case 'center':
      return 'bg-amber-500 animate-pulse';
    case 'disconnected':
      return 'bg-[#e3350d] animate-pulse';
    default:
      return 'bg-[var(--color-faint)]';
  }
}

export function TopBar({
  accounts,
  layout,
  theme,
  update,
  novatoMedianLevel,
  onSelectTab,
  onAddAccount,
  onToggleDrawer,
  onToggleTheme,
  onApplyUpdate,
  onDeferUpdate,
  onOpenPokemonTab,
  onReloadActive,
  onOpenSettings
}: TopBarProps) {
  const activeAccount =
    accounts.find((a) => a.config.id === layout.activeTab) ?? accounts[0];
  const trainerLevel =
    activeAccount?.telemetry.trainerLevel ?? activeAccount?.config.manualLevel ?? 10;

  const lastPokemon = activeAccount?.lastPokemon ?? null;
  const lastAnalysis = lastPokemon ? analyzePokemon(lastPokemon, trainerLevel) : null;

  const coach = activeAccount
    ? generateLiveCoach({
        trainerLevel,
        hasVip: activeAccount.config.hasVip,
        xpPerHour: activeAccount.telemetry.xpPerHour,
        seasonalType: activeAccount.telemetry.seasonalType,
        activePokemonTypes: activeAccount.config.activePokemonTypes,
        inPokemonCenter: activeAccount.telemetry.inPokemonCenter,
        disconnected: activeAccount.telemetry.disconnected,
        novatoMedianLevel
      })
    : null;

  const orbTone =
    activeAccount?.status === 'disconnected'
      ? 'critical'
      : activeAccount?.status === 'center'
        ? 'warn'
        : lastPokemon?.isShiny || lastPokemon?.isLegendary
          ? 'lilac'
          : activeAccount?.status === 'hunting'
            ? 'live'
            : 'neutral';

  const canAdd = accounts.length < MAX_ACCOUNTS;

  return (
    <header className="app-drag-region h-[48px] w-full bg-canvas border-b border-rule pl-3.5 pr-[144px] flex items-center justify-between gap-3 select-none shrink-0">
      {/* Left: Brand & Account Tabs */}
      <div className="flex items-center gap-2 h-full min-w-0">
        <div className="flex items-center gap-2 pr-2.5 border-r border-rule shrink-0">
          <PokeOrb size="sm" tone={orbTone} />
          <span className="text-[13px] font-semibold text-ink hidden lg:inline">PokeIdle</span>
        </div>

        <nav
          aria-label="Contas"
          className="app-no-drag flex items-center gap-1 h-full min-w-0 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            aria-current={layout.activeTab === 'dashboard' ? 'page' : undefined}
            className={`h-[30px] flex items-center gap-1.5 px-2.5 rounded-full text-xs font-medium transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap ${
              layout.activeTab === 'dashboard'
                ? 'btn-cta shadow-xs'
                : 'text-muted hover:text-ink hover:bg-wash'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Contas</span>
            <span
              className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full"
              style={{
                backgroundColor:
                  layout.activeTab === 'dashboard' ? 'rgba(128,128,128,0.22)' : 'var(--color-chip)'
              }}
            >
              {accounts.length}
            </span>
          </button>

          <div className="h-3.5 w-px bg-[var(--color-rule)] mx-0.5 shrink-0" aria-hidden="true" />

          {accounts.map((acc, index) => {
            const isActive = layout.activeTab === acc.config.id;
            const lvl = acc.telemetry.trainerLevel ?? acc.config.manualLevel;
            const num = String(index + 1).padStart(2, '0');
            return (
              <button
                key={acc.config.id}
                type="button"
                onClick={() => onSelectTab(acc.config.id)}
                aria-current={isActive ? 'page' : undefined}
                title={`${acc.config.name} — Treinador Nv ${lvl}`}
                className={`h-[30px] flex items-center gap-1.5 px-2.5 rounded-full text-xs font-medium transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap border ${
                  isActive
                    ? 'bg-wash text-ink border-soft shadow-xs'
                    : 'text-muted hover:text-ink hover:bg-wash/70 border-transparent'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotClass(acc.status)}`}
                  aria-hidden="true"
                />
                <span className="font-mono-num text-[10px] text-subtle">{num}</span>
                <span className="truncate max-w-[96px]">{acc.config.name}</span>
                <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-chip text-ink">
                  Nv {lvl}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onAddAccount}
            disabled={!canAdd}
            aria-label="Adicionar nova conta"
            title={
              canAdd
                ? 'Adicionar conta isolada (máx. 4 pelo grupo de vínculo da Wiki)'
                : 'Limite de 4 contas atingido (regra de grupo de vínculo da Wiki)'
            }
            className={`w-[28px] h-[28px] flex items-center justify-center rounded-full transition-colors duration-150 shrink-0 border ${
              canAdd
                ? 'bg-wash hover-chip text-muted hover:text-ink border-soft cursor-pointer'
                : 'text-subtle border-rule opacity-50 cursor-not-allowed'
            }`}
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </nav>
      </div>

      {/* Right: Update Pill / Buddy Pill + Minimalist Circular Controls */}
      <div className="app-no-drag flex items-center gap-1.5 shrink-0 min-w-0">
        {update.status === 'downloading' && (
          <div
            style={{
              backgroundColor: 'var(--color-sky-soft)',
              color: 'var(--color-sky-ink)'
            }}
            className="h-[30px] flex items-center gap-1.5 px-3 rounded-full text-[11px] font-medium shrink-0"
          >
            <ArrowDownToLine className="w-3.5 h-3.5 animate-bounce shrink-0" aria-hidden="true" />
            <span className="font-mono-num whitespace-nowrap">
              v{update.latestVersion} · {update.downloadProgress}%
            </span>
          </div>
        )}

        {update.status === 'ready' && (
          <div
            style={{
              backgroundColor: 'var(--color-sage-soft)',
              color: 'var(--color-sage-ink)'
            }}
            className="h-[30px] flex items-center gap-1.5 pl-3 pr-1.5 rounded-full text-[11px] font-medium shrink-0"
          >
            <button
              type="button"
              onClick={onApplyUpdate}
              title="Substituir o mesmo PokeIdle-Companion.exe e reiniciar atualizado"
              className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowDownToLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {update.autoInstallCountdownSec !== null
                  ? `v${update.latestVersion} em ${update.autoInstallCountdownSec}s`
                  : `Atualizar v${update.latestVersion}`}
              </span>
            </button>
            {update.autoInstallCountdownSec !== null && (
              <button
                type="button"
                onClick={onDeferUpdate}
                aria-label="Adiar reinício automático"
                title="Adiar reinício automático"
                className="w-5 h-5 rounded-full hover:bg-black/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {update.status === 'installing' && (
          <div
            style={{
              backgroundColor: 'var(--color-sun-soft)',
              color: 'var(--color-sun-ink)'
            }}
            className="h-[30px] flex items-center gap-1.5 px-3 rounded-full text-[11px] font-medium shrink-0"
          >
            <span>Atualizando...</span>
          </div>
        )}

        {update.status !== 'downloading' &&
          update.status !== 'ready' &&
          update.status !== 'installing' &&
          (lastPokemon && lastAnalysis ? (
          <button
            type="button"
            onClick={onOpenPokemonTab}
            title="Abrir análise do último Pokémon escaneado"
            style={{
              backgroundColor: 'var(--color-lilac)',
              color: 'var(--color-lilac-ink)'
            }}
            className="h-[30px] flex items-center gap-1.5 px-3 rounded-full text-[11px] font-medium transition-opacity hover:opacity-90 cursor-pointer max-w-[240px] min-w-0"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate whitespace-nowrap">
              {lastPokemon.species} P{lastPokemon.potency} · {lastAnalysis.verdictLabel}
            </span>
          </button>
        ) : coach ? (
          <button
            type="button"
            onClick={onToggleDrawer}
            title={coach.primaryAction.detail}
            className="h-[30px] flex items-center gap-2 px-3 rounded-full text-[11px] font-medium pill-float text-ink cursor-pointer max-w-[230px] min-w-0"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                coach.primaryAction.severity === 'critical'
                  ? 'bg-[#e3350d]'
                  : coach.primaryAction.severity === 'warn'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
              aria-hidden="true"
            />
            <span className="truncate whitespace-nowrap">{coach.primaryAction.title}</span>
          </button>
        ) : null)}

        <div className="flex items-center gap-1 pl-1">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo noturno'}
            title={theme === 'dark' ? 'Modo claro' : 'Modo escuro / noturno'}
            className="w-[30px] h-[30px] flex items-center justify-center rounded-full bg-wash hover-chip border border-soft text-muted hover:text-ink transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          {layout.activeTab !== 'dashboard' && (
            <button
              type="button"
              onClick={onReloadActive}
              aria-label="Recarregar página do jogo"
              title="Recarregar conta ativa"
              className="w-[30px] h-[30px] flex items-center justify-center rounded-full bg-wash hover-chip border border-soft text-muted hover:text-ink transition-colors cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleDrawer}
            aria-expanded={layout.drawerOpen}
            aria-label="Alternar painel lateral (Ctrl+H)"
            title="Alternar painel Poké-Buddy (Ctrl+H)"
            className={`h-[30px] flex items-center gap-1.5 px-2.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
              layout.drawerOpen
                ? 'btn-cta border-transparent'
                : 'bg-wash hover-chip text-ink border-soft'
            }`}
          >
            {layout.drawerOpen ? (
              <PanelRightClose className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span className="font-mono-num hidden xl:inline">Ctrl+H</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Abrir configurações"
            title="Configurações"
            className="w-[30px] h-[30px] flex items-center justify-center rounded-full bg-wash hover-chip border border-soft text-muted hover:text-ink transition-colors cursor-pointer shrink-0"
          >
            <Settings className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
