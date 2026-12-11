import { useEffect, useState } from 'react';
import { createInitialAutomationRuntime } from '../core/automation/recovery-machine';
import { createDefaultAutomationConfig } from '../core/automation/restock-planner';
import {
  AccountAutomationConfig,
  AccountConfig,
  AppSettings,
  AppState,
  DrawerTab,
  ParsedPokemonSheet
} from '../core/types';
import { CoachDrawer } from './components/CoachDrawer';
import { DashboardView } from './components/DashboardView';
import { PokeOrb } from './components/PokeOrb';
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
        activePokemonTypes: ['FIRE'],
        automation: createDefaultAutomationConfig()
      },
      telemetry: {
        trainerLevel: null,
        currentGold: null,
        inventory: {},
        liveBonuses: { twitch: null, kick: null },
        huntName: null,
        huntSlug: null,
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
      automationRuntime: createInitialAutomationRuntime(),
      lastPokemon: null,
      pokemonHistory: [],
      status: 'idle',
      isLoaded: false
    }
  ],
  settings: {
    pokeidleUrl: 'https://pokeidle.io',
    theme: 'light',
    minimizeToTray: true,
    alertNotifications: true,
    autoUpdateEnabled: true,
    autoRestartOnUpdate: true,
    novatoMedianLevel: 1605,
    ai: {
      provider: 'local',
      model: 'wiki-rag',
      ollamaUrl: 'http://localhost:11434',
      hasApiKey: false
    }
  },
  layout: {
    activeTab: 'dashboard',
    drawerOpen: true,
    drawerTab: 'coach'
  },
  update: {
    status: 'idle',
    currentVersion: '1.3.1',
    latestVersion: null,
    downloadProgress: 0,
    releaseUrl: null,
    canSelfReplace: false,
    stagedExePath: null,
    autoInstallCountdownSec: null,
    errorMessage: null,
    lastCheckedAt: null
  }
};

export default function App() {
  const [state, setState] = useState<AppState>(FALLBACK_STATE);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
  }, [state.settings.theme]);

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

  const handleToggleTheme = () => {
    const nextTheme = state.settings.theme === 'dark' ? 'light' : 'dark';
    if (bridge) {
      void bridge.updateSettings({ theme: nextTheme }).then(setState);
    } else {
      setState((prev) => ({ ...prev, settings: { ...prev.settings, theme: nextTheme } }));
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
    <div className="h-screen w-screen flex flex-col bg-canvas text-ink overflow-hidden">
      <TopBar
        accounts={state.accounts}
        layout={state.layout}
        theme={state.settings.theme}
        update={state.update}
        novatoMedianLevel={state.settings.novatoMedianLevel}
        onSelectTab={(tab) => void setLayout({ activeTab: tab })}
        onAddAccount={() => void handleAddAccount()}
        onToggleDrawer={() => void setLayout({ drawerOpen: !state.layout.drawerOpen })}
        onToggleTheme={handleToggleTheme}
        onApplyUpdate={() => {
          if (!bridge) return;
          void bridge.applyUpdateNow().then((res) => {
            if (!res.ok && res.error) {
              setErrorBanner(res.error);
              setTimeout(() => setErrorBanner(null), 5000);
            }
          });
        }}
        onDeferUpdate={() => {
          if (bridge) void bridge.deferUpdate().then(setState);
        }}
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
          style={{
            backgroundColor: 'var(--color-poke-soft)',
            color: 'var(--color-poke-ink)'
          }}
          className="border-b border-rule text-xs px-4 py-1.5 text-center font-medium"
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
            <div className="h-full w-full bg-wash flex flex-col items-center justify-center gap-3 text-xs text-muted">
              <PokeOrb size="lg" tone="live" />
              <span>Conectando {activeAccount?.config.name} ao PokeIdle...</span>
            </div>
          )}
        </main>

        {state.layout.drawerOpen && activeAccount && (
          <CoachDrawer
            account={activeAccount}
            activeTab={state.layout.drawerTab}
            aiConfig={state.settings.ai}
            novatoMedianLevel={state.settings.novatoMedianLevel}
            onChangeTab={(drawerTab: DrawerTab) => void setLayout({ drawerTab })}
            onUpdateAccount={(patch) => {
              if (bridge) {
                void bridge.updateAccountManual(activeAccount.config.id, patch).then(setState);
              }
            }}
            onUpdateAutomation={(patch: Partial<AccountAutomationConfig>) => {
              if (bridge) {
                void bridge.updateAutomation(activeAccount.config.id, patch).then(setState);
              }
            }}
            onTriggerManualRecovery={() => {
              if (bridge) {
                void bridge.triggerManualRecovery(activeAccount.config.id).then(setState);
              }
            }}
            onTriggerManualBuy={() => {
              if (bridge) {
                void bridge.triggerManualBuy(activeAccount.config.id).then(setState);
              }
            }}
            onResetDeathLoop={() => {
              if (bridge) {
                void bridge.resetDeathLoop(activeAccount.config.id).then(setState);
              }
            }}
            onOpenLiveChannel={(url, external) => {
              if (bridge) {
                void bridge.openLiveChannel(activeAccount.config.id, url, external).then((res) => {
                  if (!res.ok && res.error) {
                    setErrorBanner(res.error);
                    setTimeout(() => setErrorBanner(null), 4000);
                  }
                });
              }
            }}
            onAskCoach={async (question, history) => {
              if (!bridge) {
                return {
                  content: 'Chat do Coach disponível no app desktop.',
                  sources: [],
                  engineLabel: 'Wiki Local'
                };
              }
              return await bridge.askCoach({
                accountId: activeAccount.config.id,
                question,
                history
              });
            }}
            onOpenSettings={() => void openSettings(true)}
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
          update={state.update}
          activeAccountId={
            state.layout.activeTab === 'dashboard' ? null : state.layout.activeTab
          }
          onSave={(patch: Partial<AppSettings>) => {
            if (bridge) void bridge.updateSettings(patch).then(setState);
          }}
          onSetAiApiKey={(plainKey: string) => {
            if (bridge) void bridge.setAiApiKey(plainKey).then(setState);
          }}
          onCheckForUpdates={() => {
            if (bridge) void bridge.checkForUpdates().then(setState);
          }}
          onApplyUpdate={() => {
            if (!bridge) return;
            void bridge.applyUpdateNow().then((res) => {
              if (!res.ok && res.error) {
                setErrorBanner(res.error);
                setTimeout(() => setErrorBanner(null), 5000);
              }
            });
          }}
          onClose={() => void openSettings(false)}
          onRequestDiagnostics={(accId) =>
            bridge ? bridge.requestDiagnostics(accId) : Promise.resolve(null)
          }
          onLoadLogs={() =>
            bridge
              ? bridge.getAppLogs(150)
              : Promise.resolve({ path: '', content: 'Disponível no app desktop.' })
          }
          onOpenLogsFolder={() => {
            if (bridge) void bridge.openLogsFolder();
          }}
          onCopyLogs={handleCopyText}
        />
      )}
    </div>
  );
}
