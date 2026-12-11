import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AccountConfig,
  AppSettings,
  AppState,
  DrawerTab,
  ParsedPokemonSheet
} from '../core/types';
import { CoachDrawer } from './components/CoachDrawer';
import { DashboardView } from './components/DashboardView';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';

const FALLBACK_STATE: AppState = {
  accounts: [
    {
      config: {
        id: 'acc-1',
        name: 'Conta 1 (Main)',
        manualLevel: 10,
        hasVip: true,
        activePokemonTypes: ['FIRE']
      },
      telemetry: {
        trainerLevel: null,
        huntName: null,
        huntLevel: null,
        xpPerHour: null,
        goldPerHour: null,
        killsPerHour: null,
        seasonalDayName: null,
        seasonalType: null,
        inPokemonCenter: false,
        disconnected: false,
        shiniesSeenSession: null,
        shiniesCaughtSession: null,
        updatedAt: 0
      },
      lastPokemon: null,
      pokemonHistory: [],
      status: 'idle',
      isLoaded: false
    }
  ],
  settings: {
    pokeidleUrl: 'https://pokeidle.io',
    minimizeToTray: true,
    alertNotifications: true,
    novatoMedianLevel: 1605
  },
  layout: {
    activeTab: 'dashboard',
    drawerOpen: true,
    drawerTab: 'coach'
  }
};

export default function App() {
  const [state, setState] = useState<AppState>(FALLBACK_STATE);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    const bridge = window.pokeidleShell;
    if (!bridge) return;

    void bridge.getInitialState().then(setState);
    const unsubState = bridge.onStateUpdate(setState);
    const unsubPokemon = bridge.onPokemonInspected(({ accountId }) => {
      setState((prev) => {
        if (prev.layout.activeTab === accountId && prev.layout.drawerOpen) {
          void bridge.setLayout({ drawerTab: 'pokemon' });
        }
        return prev;
      });
    });

    return () => {
      unsubState();
      unsubPokemon();
    };
  }, []);

  const bridge = window.pokeidleShell;

  const setLayout = async (patch: Partial<AppState['layout']>) => {
    if (bridge) {
      await bridge.setLayout(patch);
    } else {
      setState((prev) => ({ ...prev, layout: { ...prev.layout, ...patch } }));
    }
  };

  const openSettings = async (open: boolean) => {
    setSettingsOpen(open);
    if (bridge) {
      await bridge.setModalOverlayOpen(open);
    }
  };

  const handleAddAccount = async () => {
    if (!bridge) return;
    try {
      const next = await bridge.addAccount();
      setState(next);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao adicionar conta.');
      setTimeout(() => setErrorBanner(null), 4000);
    }
  };

  const activeAccount =
    state.accounts.find((a) => a.config.id === state.layout.activeTab) ?? state.accounts[0];

  const handleCopyText = (text: string) => {
    if (bridge) {
      void bridge.copyText(text);
    } else {
      void navigator.clipboard?.writeText(text);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#090914] text-slate-100 overflow-hidden">
      <TopBar
        accounts={state.accounts}
        layout={state.layout}
        novatoMedianLevel={state.settings.novatoMedianLevel}
        onSelectTab={(tab) => void setLayout({ activeTab: tab })}
        onAddAccount={() => void handleAddAccount()}
        onToggleDrawer={() => void setLayout({ drawerOpen: !state.layout.drawerOpen })}
        onOpenPokemonTab={() =>
          void setLayout({ drawerOpen: true, drawerTab: 'pokemon' })
        }
        onReloadActive={() => {
          if (bridge && state.layout.activeTab !== 'dashboard') {
            void bridge.reloadAccount(state.layout.activeTab);
          }
        }}
        onOpenSettings={() => void openSettings(true)}
      />

      {errorBanner && (
        <div
          role="alert"
          className="bg-rose-600/95 text-white text-xs px-4 py-1.5 text-center font-semibold"
        >
          {errorBanner}
        </div>
      )}

      <div className="flex-1 flex min-h-0 relative">
        <main className="flex-1 min-w-0 h-full">
          {state.layout.activeTab === 'dashboard' ? (
            <DashboardView
              accounts={state.accounts}
              onOpenAccount={(id) => void setLayout({ activeTab: id })}
              onAddAccount={() => void handleAddAccount()}
              onRemoveAccount={(id) => {
                if (bridge) void bridge.removeAccount(id).then(setState);
              }}
              onReloadAccount={(id) => {
                if (bridge) void bridge.reloadAccount(id);
              }}
              onUpdateAccount={(id, patch: Partial<AccountConfig>) => {
                if (bridge) void bridge.updateAccountManual(id, patch).then(setState);
              }}
              onCopySummary={handleCopyText}
            />
          ) : (
            <div className="h-full w-full bg-hud-grid flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-5 h-5 text-violet-400 animate-spin" aria-hidden="true" />
              <span>Conectando {activeAccount?.config.name} ao PokeIdle...</span>
            </div>
          )}
        </main>

        {state.layout.drawerOpen && activeAccount && (
          <CoachDrawer
            account={activeAccount}
            activeTab={state.layout.drawerTab}
            novatoMedianLevel={state.settings.novatoMedianLevel}
            onChangeTab={(drawerTab: DrawerTab) => void setLayout({ drawerTab })}
            onUpdateAccount={(patch) => {
              if (bridge) {
                void bridge.updateAccountManual(activeAccount.config.id, patch).then(setState);
              }
            }}
            onInspectManualPokemon={(sheet: ParsedPokemonSheet) => {
              if (bridge) {
                void bridge.inspectManualPokemon(activeAccount.config.id, sheet).then(setState);
              }
            }}
            onCopyText={handleCopyText}
          />
        )}
      </div>

      {settingsOpen && (
        <SettingsModal
          settings={state.settings}
          activeAccountId={
            state.layout.activeTab === 'dashboard' ? null : state.layout.activeTab
          }
          onSave={(patch: Partial<AppSettings>) => {
            if (bridge) void bridge.updateSettings(patch).then(setState);
          }}
          onClose={() => void openSettings(false)}
          onRequestDiagnostics={(accId) =>
            bridge ? bridge.requestDiagnostics(accId) : Promise.resolve(null)
          }
        />
      )}
    </div>
  );
}
