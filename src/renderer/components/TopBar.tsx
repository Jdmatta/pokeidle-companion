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
import { analyzePokemon } from '../../core/wiki/pokemon';
import { generateLiveCoach } from '../../core/wiki/coach';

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
      return 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]';
    case 'center':
      return 'bg-amber-400 animate-pulse';
    case 'disconnected':
      return 'bg-rose-500 animate-pulse';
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
    <header className="h-[48px] w-full bg-[#0e1420] border-b border-[#1e293b] px-3 flex items-center justify-between gap-2 select-none">
      <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto">
        <button
          onClick={() => onSelectTab('dashboard')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer shrink-0 ${
            layout.activeTab === 'dashboard'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'text-slate-300 hover:bg-slate-800/80 border border-transparent'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Resumo ({accounts.length})</span>
        </button>

        <div className="h-4 w-px bg-slate-800 mx-0.5 shrink-0" />

        {accounts.map((acc) => {
          const isActive = layout.activeTab === acc.config.id;
          const lvl = acc.telemetry.trainerLevel ?? acc.config.manualLevel;
          return (
            <button
              key={acc.config.id}
              onClick={() => onSelectTab(acc.config.id)}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-[#1a2335] text-white border border-slate-600'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
              }`}
              title={`${acc.config.name} · Nv ${lvl}`}
            >
              <span className={`w-2 h-2 rounded-full ${statusDotClass(acc.status)}`} />
              <span className="truncate max-w-[110px]">{acc.config.name}</span>
              <span className="text-[10px] px-1 py-0.2 rounded bg-slate-800 text-slate-300 font-mono">
                Nv {lvl}
              </span>
            </button>
          );
        })}

        <button
          onClick={onAddAccount}
          disabled={!canAdd}
          title={
            canAdd
              ? 'Adicionar conta isolada (máx. 4 pelo grupo de vínculo da Wiki)'
              : 'Limite de 4 contas atingido (regra de grupo de vínculo da Wiki)'
          }
          className={`flex items-center justify-center w-7 h-7 rounded-md text-xs transition shrink-0 ${
            canAdd
              ? 'text-slate-300 hover:bg-slate-800 hover:text-emerald-300 cursor-pointer border border-slate-800'
              : 'text-slate-600 cursor-not-allowed border border-slate-900'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {lastPokemon && lastAnalysis ? (
          <button
            onClick={onOpenPokemonTab}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs text-emerald-200 transition cursor-pointer max-w-[280px]"
            title="Último Pokémon detectado automaticamente — clique para abrir análise"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate font-medium">
              {lastPokemon.isShiny ? '✨ ' : ''}
              {lastPokemon.species} P{lastPokemon.potency} → {lastAnalysis.verdictLabel}
            </span>
          </button>
        ) : coach ? (
          <button
            onClick={onToggleDrawer}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs transition cursor-pointer max-w-[270px] ${
              coach.primaryAction.severity === 'critical'
                ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
                : coach.primaryAction.severity === 'warn'
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                  : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-emerald-500/40'
            }`}
            title={coach.primaryAction.detail}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span className="truncate">{coach.primaryAction.title}</span>
          </button>
        ) : null}

        {layout.activeTab !== 'dashboard' && (
          <button
            onClick={onReloadActive}
            title="Recarregar página do jogo"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}

        <button
          onClick={onToggleDrawer}
          title="Alternar painel Coach (Ctrl+H)"
          className={`flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium border transition cursor-pointer ${
            layout.drawerOpen
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
              : 'bg-slate-800/70 text-slate-300 border-slate-700 hover:text-white'
          }`}
        >
          {layout.drawerOpen ? (
            <PanelRightClose className="w-3.5 h-3.5" />
          ) : (
            <PanelRightOpen className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">Ctrl+H</span>
        </button>

        <button
          onClick={onOpenSettings}
          title="Configurações"
          className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
