import {
  ArrowDownToLine,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Sparkles,
  Sun,
  X
} from 'lucide-react';
import {
  AccountRuntimeState,
  ShellLayout,
  ThemeMode,
  UpdateState
} from '../../core/types';
import { analyzePokemon } from '../../core/wiki/pokemon';

interface TopBarProps {
  accounts: AccountRuntimeState[];
  activeAccount: AccountRuntimeState | undefined;
  isGameView: boolean;
  layout: ShellLayout;
  theme: ThemeMode;
  update: UpdateState;
  onSelectAccountContext: (accountId: string) => void;
  onToggleDrawer: () => void;
  onToggleTheme: () => void;
  onApplyUpdate: () => void;
  onDeferUpdate: () => void;
  onOpenPokemonTab: () => void;
  onReloadActive: () => void;
}

const SECTION_TITLES: Record<string, string> = {
  dashboard: 'Início',
  activity: 'Atividade & Logs',
  auto: 'Automação & Compras NPC',
  coach: 'Coach IA & Estudos',
  twitch: 'Twitch · Streamers Oficiais',
  kick: 'Kick · Streamers Oficiais',
  settings: 'Configurações'
};

export function TopBar({
  accounts,
  activeAccount,
  isGameView,
  layout,
  theme,
  update,
  onSelectAccountContext,
  onToggleDrawer,
  onToggleTheme,
  onApplyUpdate,
  onDeferUpdate,
  onOpenPokemonTab,
  onReloadActive
}: TopBarProps) {
  const trainerLevel =
    activeAccount?.telemetry.trainerLevel ?? activeAccount?.config.manualLevel ?? 10;
  const lastPokemon = activeAccount?.lastPokemon ?? null;
  const lastAnalysis = lastPokemon ? analyzePokemon(lastPokemon, trainerLevel) : null;

  const pageTitle = isGameView
    ? `${activeAccount?.config.name ?? 'Conta'} · Nv ${trainerLevel}`
    : SECTION_TITLES[layout.activeTab] ?? 'PokeIdle Companion';

  return (
    <header className="app-drag-region h-[38px] w-full bg-sidebar border-b border-rule pl-3 pr-[144px] flex items-center justify-between gap-3 select-none shrink-0">
      {/* Left: Quiet Breadcrumb + Context Account Switcher on workspace pages */}
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="text-[12px] font-medium text-ink truncate">{pageTitle}</span>

        {isGameView && activeAccount?.telemetry.huntName && (
          <span className="text-[11px] text-subtle truncate hidden md:inline">
            / {activeAccount.telemetry.huntName}
          </span>
        )}

        {!isGameView && accounts.length > 1 && (
          <div className="app-no-drag flex items-center gap-1.5 pl-2 border-l border-rule">
            <span className="text-[10.5px] text-subtle hidden sm:inline">Conta:</span>
            <select
              aria-label="Selecionar conta de contexto"
              value={activeAccount?.config.id ?? accounts[0]?.config.id ?? ''}
              onChange={(e) => onSelectAccountContext(e.target.value)}
              className="h-6 rounded-md bg-wash border border-soft px-2 text-[11px] text-ink cursor-pointer"
            >
              {accounts.map((a) => (
                <option key={a.config.id} value={a.config.id}>
                  {a.config.name} (Nv {a.telemetry.trainerLevel ?? a.config.manualLevel})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Update Pill / Last Pokemon Pill + Minimal Controls */}
      <div className="app-no-drag flex items-center gap-1.5 shrink-0">
        {update.status === 'downloading' && (
          <div
            style={{
              backgroundColor: 'var(--color-sky-soft)',
              color: 'var(--color-sky-ink)'
            }}
            className="h-6 flex items-center gap-1.5 px-2.5 rounded-md text-[11px] font-medium"
          >
            <ArrowDownToLine className="w-3 h-3 animate-bounce" aria-hidden="true" />
            <span className="font-mono-num">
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
            className="h-6 flex items-center gap-1 pl-2.5 pr-1 rounded-md text-[11px] font-medium"
          >
            <button
              type="button"
              onClick={onApplyUpdate}
              title="Substituir o mesmo PokeIdle-Companion.exe e reiniciar"
              className="flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ArrowDownToLine className="w-3 h-3" aria-hidden="true" />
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
                aria-label="Adiar atualização automática"
                className="w-4 h-4 rounded hover:bg-black/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {update.status === 'installing' && (
          <span
            style={{
              backgroundColor: 'var(--color-sun-soft)',
              color: 'var(--color-sun-ink)'
            }}
            className="h-6 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center"
          >
            Atualizando...
          </span>
        )}

        {isGameView && lastPokemon && lastAnalysis && update.status !== 'downloading' && update.status !== 'ready' && (
          <button
            type="button"
            onClick={onOpenPokemonTab}
            style={{
              backgroundColor: 'var(--color-accent-soft)',
              color: 'var(--color-accent-ink)'
            }}
            className="h-6 flex items-center gap-1.5 px-2.5 rounded-md text-[11px] font-medium cursor-pointer max-w-[220px]"
          >
            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {lastPokemon.species} P{lastPokemon.potency} · {lastAnalysis.verdictLabel}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
          title={theme === 'dark' ? 'Alternar para modo claro' : 'Alternar para modo escuro'}
          className="w-6 h-6 rounded-md flex items-center justify-center text-muted hover:text-ink hover-chip transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>

        {isGameView && (
          <>
            <button
              type="button"
              onClick={onReloadActive}
              aria-label="Recarregar página do jogo"
              title="Recarregar conta ativa"
              className="w-6 h-6 rounded-md flex items-center justify-center text-muted hover:text-ink hover-chip transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleDrawer}
              aria-expanded={layout.drawerOpen}
              aria-label="Alternar painel lateral direito (Ctrl+H)"
              title="Painel Coach/Pokédex (Ctrl+H)"
              className={`h-6 flex items-center gap-1 px-2 rounded-md text-[10.5px] font-medium transition-colors cursor-pointer ${
                layout.drawerOpen
                  ? 'btn-cta'
                  : 'bg-wash text-muted hover:text-ink border border-soft'
              }`}
            >
              {layout.drawerOpen ? (
                <PanelRightClose className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="font-mono-num hidden lg:inline">Ctrl+H</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
