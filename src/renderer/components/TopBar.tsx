import {
  Activity,
  LayoutGrid,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Zap
} from 'lucide-react';
import { AccountRuntimeState, MAX_ACCOUNTS, ShellLayout } from '../../core/types';
import { generateLiveCoach } from '../../core/wiki/coach';
import { analyzePokemon } from '../../core/wiki/pokemon';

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
      return 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.75)]';
    case 'center':
      return 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.75)] animate-pulse';
    case 'disconnected':
      return 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)] animate-pulse';
    default:
      return 'bg-slate-500';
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

  const canAdd = accounts.length < MAX_ACCOUNTS;

  return (
    <header className="app-drag-region h-[44px] w-full bg-[#0c0c1a] border-b border-white/[0.08] pl-3 pr-[144px] flex items-center justify-between gap-3 select-none shrink-0">
      {/* Brand + Navigation Tabs */}
      <div className="flex items-center gap-1 h-full min-w-0">
        <div className="flex items-center gap-2 pr-2.5 mr-1 border-r border-white/[0.08] shrink-0">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <circle cx="12" cy="12" r="10" stroke="#7C3AED" strokeWidth="1.75" fill="#131326" />
            <path d="M2.5 12H21.5" stroke="#090914" strokeWidth="2.4" />
            <path d="M4 11A8.2 8.2 0 0 1 20 11" fill="#F43F5E" fillOpacity="0.9" />
            <circle cx="12" cy="12" r="3.4" fill="#090914" stroke="#A78BFA" strokeWidth="1.5" />
            <circle cx="12" cy="12" r="1.4" fill="#10B981" />
          </svg>
          <span className="font-display text-[13px] font-bold tracking-wider uppercase text-white hidden lg:inline">
            PokeIdle
          </span>
        </div>

        <nav
          aria-label="Navegação de contas"
          className="app-no-drag flex items-center gap-1 h-full min-w-0 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            aria-current={layout.activeTab === 'dashboard' ? 'page' : undefined}
            className={`relative h-[30px] flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer shrink-0 whitespace-nowrap ${
              layout.activeTab === 'dashboard'
                ? 'bg-violet-600/20 text-violet-200 ring-1 ring-inset ring-violet-500/40'
                : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Hub</span>
            <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.07] text-slate-300">
              {accounts.length}/{MAX_ACCOUNTS}
            </span>
          </button>

          <div className="h-4 w-px bg-white/[0.08] mx-1 shrink-0" aria-hidden="true" />

          {accounts.map((acc) => {
            const isActive = layout.activeTab === acc.config.id;
            const lvl = acc.telemetry.trainerLevel ?? acc.config.manualLevel;
            return (
              <button
                key={acc.config.id}
                type="button"
                onClick={() => onSelectTab(acc.config.id)}
                aria-current={isActive ? 'page' : undefined}
                title={`${acc.config.name} — Treinador Nv ${lvl}`}
                className={`relative h-[30px] flex items-center gap-2 px-2.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer shrink-0 whitespace-nowrap ${
                  isActive
                    ? 'bg-[#1a1933] text-white ring-1 ring-inset ring-violet-500/45 shadow-[0_0_16px_-4px_rgba(124,58,237,0.45)]'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${statusDotClass(acc.status)}`}
                  aria-hidden="true"
                />
                <span className="truncate max-w-[110px]">{acc.config.name}</span>
                <span className="font-mono-num text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/35 text-violet-200/90">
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
            className={`w-[28px] h-[28px] flex items-center justify-center rounded-lg transition-colors duration-150 shrink-0 ${
              canAdd
                ? 'text-slate-400 hover:text-white hover:bg-violet-500/20 border border-dashed border-white/15 hover:border-violet-400/50 cursor-pointer'
                : 'text-slate-600 border border-white/[0.05] cursor-not-allowed'
            }`}
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
          </button>
        </nav>
      </div>

      {/* Live Minimalist Pill + Right Controls */}
      <div className="app-no-drag flex items-center gap-1.5 shrink-0 min-w-0">
        {lastPokemon && lastAnalysis ? (
          <button
            type="button"
            onClick={onOpenPokemonTab}
            title="Clique para abrir a análise completa do último Pokémon detectado"
            className="h-[28px] flex items-center gap-1.5 px-2.5 rounded-full bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-[11px] text-violet-100 transition-colors duration-150 cursor-pointer max-w-[260px] min-w-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate whitespace-nowrap font-medium">
              {lastPokemon.species} P{lastPokemon.potency} · {lastAnalysis.verdictLabel}
            </span>
          </button>
        ) : coach ? (
          <button
            type="button"
            onClick={onToggleDrawer}
            title={coach.primaryAction.detail}
            className={`h-[28px] flex items-center gap-1.5 px-2.5 rounded-full border text-[11px] font-medium transition-colors duration-150 cursor-pointer max-w-[250px] min-w-0 ${
              coach.primaryAction.severity === 'critical'
                ? 'bg-rose-500/20 border-rose-500/45 text-rose-100'
                : coach.primaryAction.severity === 'warn'
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-100'
                  : 'bg-[#15152b] border-white/[0.1] text-slate-200 hover:border-violet-400/45'
            }`}
          >
            {coach.primaryAction.severity === 'critical' ? (
              <Activity className="w-3.5 h-3.5 text-rose-400 shrink-0" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Zap className="w-3.5 h-3.5 text-violet-400 shrink-0" strokeWidth={2} aria-hidden="true" />
            )}
            <span className="truncate whitespace-nowrap">{coach.primaryAction.title}</span>
          </button>
        ) : null}

        {layout.activeTab !== 'dashboard' && (
          <button
            type="button"
            onClick={onReloadActive}
            aria-label="Recarregar conta ativa"
            title="Recarregar aba do jogo"
            className="w-[30px] h-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.07] transition-colors duration-150 cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleDrawer}
          aria-expanded={layout.drawerOpen}
          aria-label="Alternar painel lateral Coach (Ctrl+H)"
          title="Alternar painel Coach (Ctrl+H)"
          className={`h-[30px] flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors duration-150 cursor-pointer shrink-0 whitespace-nowrap ${
            layout.drawerOpen
              ? 'bg-violet-600/25 text-violet-100 border-violet-400/45'
              : 'bg-white/[0.04] text-slate-300 border-white/[0.1] hover:text-white hover:border-white/20'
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
          className="w-[30px] h-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.07] transition-colors duration-150 cursor-pointer shrink-0"
        >
          <Settings className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
