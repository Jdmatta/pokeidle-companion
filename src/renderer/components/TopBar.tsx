import {
  LayoutGrid,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Settings,
  Sparkles
} from 'lucide-react';
import { AccountRuntimeState, MAX_ACCOUNTS, ShellLayout } from '../../core/types';
import { generateLiveCoach } from '../../core/wiki/coach';
import { analyzePokemon } from '../../core/wiki/pokemon';
import { PokeOrb } from './PokeOrb';

interface TopBarProps {
  accounts: AccountRuntimeState[];
  layout: ShellLayout;
  novatoMedianLevel: number;
  onSelectTab: (tab: 'dashboard' | string) => void;
  onAddAccount: () => void;
  onToggleDrawer: () => void;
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
      return 'bg-[#c6c6c0]';
  }
}

export function TopBar({
  accounts,
  layout,
  novatoMedianLevel,
  onSelectTab,
  onAddAccount,
  onToggleDrawer,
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
    <header className="app-drag-region h-[48px] w-full bg-white border-b border-[#ebebe7] pl-3.5 pr-[144px] flex items-center justify-between gap-3 select-none shrink-0">
      {/* Left: Brand & Account Tabs */}
      <div className="flex items-center gap-2 h-full min-w-0">
        <div className="flex items-center gap-2 pr-2.5 border-r border-[#ebebe7] shrink-0">
          <PokeOrb size="sm" tone={orbTone} />
          <span className="text-[13px] font-semibold text-[#161615] hidden lg:inline">
            PokeIdle
          </span>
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
                ? 'bg-[#161615] text-white shadow-xs'
                : 'text-[#666660] hover:text-[#161615] hover:bg-[#f5f5f2]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Contas</span>
            <span
              className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded-full ${
                layout.activeTab === 'dashboard'
                  ? 'bg-white/15 text-white'
                  : 'bg-[#efefeb] text-[#666660]'
              }`}
            >
              {accounts.length}
            </span>
          </button>

          <div className="h-3.5 w-px bg-[#ebebe7] mx-0.5 shrink-0" aria-hidden="true" />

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
                className={`h-[30px] flex items-center gap-1.5 px-2.5 rounded-full text-xs font-medium transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap ${
                  isActive
                    ? 'bg-[#f5f5f2] text-[#161615] ring-1 ring-inset ring-black/[0.08] shadow-[0_2px_8px_-4px_rgba(22,22,21,0.18)]'
                    : 'text-[#666660] hover:text-[#161615] hover:bg-[#f5f5f2]/70'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotClass(acc.status)}`}
                  aria-hidden="true"
                />
                <span className="font-mono-num text-[10px] text-[#8a8a85]">{num}</span>
                <span className="truncate max-w-[100px]">{acc.config.name}</span>
                <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-[#efefeb] text-[#161615]">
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
            className={`w-[28px] h-[28px] flex items-center justify-center rounded-full transition-colors duration-150 shrink-0 ${
              canAdd
                ? 'bg-[#f5f5f2] hover:bg-[#efefeb] text-[#666660] hover:text-[#161615] border border-black/[0.06] cursor-pointer'
                : 'text-[#c6c6c0] border border-[#ebebe7] cursor-not-allowed'
            }`}
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </nav>
      </div>

      {/* Right: Floating Buddy Pill + Minimalist Circular Controls */}
      <div className="app-no-drag flex items-center gap-1.5 shrink-0 min-w-0">
        {lastPokemon && lastAnalysis ? (
          <button
            type="button"
            onClick={onOpenPokemonTab}
            title="Abrir análise do último Pokémon escaneado"
            className="h-[30px] flex items-center gap-1.5 px-3 rounded-full bg-[#f2e6fc] hover:bg-[#e8d5fa] text-[#8b3dcc] text-[11px] font-medium transition-colors duration-150 cursor-pointer max-w-[260px] min-w-0"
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
            className={`h-[30px] flex items-center gap-2 px-3 rounded-full text-[11px] font-medium transition-all duration-150 cursor-pointer max-w-[250px] min-w-0 ${
              coach.primaryAction.severity === 'critical'
                ? 'bg-[#fef1ee] border border-[#e3350d]/25 text-[#c8281d]'
                : coach.primaryAction.severity === 'warn'
                  ? 'bg-[#fbf7d1] border border-amber-500/25 text-[#7c5c00]'
                  : 'pill-float text-[#161615] hover:bg-white'
            }`}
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
        ) : null}

        {/* Floating circular button group inspired by adamperlis.com */}
        <div className="flex items-center gap-1 pl-1">
          {layout.activeTab !== 'dashboard' && (
            <button
              type="button"
              onClick={onReloadActive}
              aria-label="Recarregar página do jogo"
              title="Recarregar conta ativa"
              className="w-[30px] h-[30px] flex items-center justify-center rounded-full bg-[#f5f5f2] hover:bg-[#efefeb] border border-black/[0.06] text-[#666660] hover:text-[#161615] transition-colors cursor-pointer shrink-0"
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
                ? 'bg-[#161615] text-white border-[#161615]'
                : 'bg-[#f5f5f2] hover:bg-[#efefeb] text-[#161615] border-black/[0.06]'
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
            className="w-[30px] h-[30px] flex items-center justify-center rounded-full bg-[#f5f5f2] hover:bg-[#efefeb] border border-black/[0.06] text-[#666660] hover:text-[#161615] transition-colors cursor-pointer shrink-0"
          >
            <Settings className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
