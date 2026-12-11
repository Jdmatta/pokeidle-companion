import { useEffect, useState } from 'react';
import { createInitialAutomationRuntime } from '../core/automation/recovery-machine';
import { createDefaultAutomationConfig } from '../core/automation/restock-planner';
import {
  AccountAutomationConfig,
  AccountConfig,
  AppSettings,
  AppState,
  CoachChatMessage,
  DrawerTab,
  LiveChannelPreference,
  LiveViewerSettings,
  ParsedPokemonSheet
} from '../core/types';
import { ActivityPage } from './components/ActivityPage';
import { AutoPage } from './components/AutoPage';
import { CoachDrawer } from './components/CoachDrawer';
import { CoachPage } from './components/CoachPage';
import { DashboardView } from './components/DashboardView';
import { LivePlatformPage } from './components/LivePlatformPage';
import { PokeOrb } from './components/PokeOrb';
import { SettingsPage } from './components/SettingsPage';
import { Sidebar } from './components/Sidebar';
import { StatusFooter } from './components/StatusFooter';
import { TopBar } from './components/TopBar';

const WORKSPACE_SECTIONS = new Set([
  'dashboard',
  'activity',
  'auto',
  'coach',
  'twitch',
  'kick',
  'settings'
]);

const FALLBACK_STATE: AppState = {
  accounts: [
    {
      config: {
        id: 'acc-1',
        name: 'Conta 1 (Main)',
        manualLevel: 10,
        hasVip: true,
        activePokemonTypes: ['FIRE'],
        automation: createDefaultAutomationConfig(),
        liveChannelPrefs: {}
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
      isLoaded: false,
      memoryMb: null
    }
  ],
  settings: {
    pokeidleUrl: 'https://pokeidle.io',
    theme: 'dark',
    minimizeToTray: true,
    alertNotifications: true,
    autoUpdateEnabled: true,
    autoRestartOnUpdate: true,
    novatoMedianLevel: 1605,
    ai: {
      provider: 'local',
      model: 'wiki-rag',
      ollamaUrl: 'http://localhost:11434',
      hasApiKey: false,
      webResearchEnabled: true
    },
    liveViewer: {
      compactMode: true,
      muted: true
    }
  },
  layout: {
    activeTab: 'dashboard',
    selectedAccountId: 'acc-1',
    sidebarCollapsed: false,
    drawerOpen: true,
    drawerTab: 'coach'
  },
  update: {
    status: 'idle',
    currentVersion: '2.1.0',
    latestVersion: null,
    downloadProgress: 0,
    releaseUrl: null,
    canSelfReplace: false,
    stagedExePath: null,
    autoInstallCountdownSec: null,
    errorMessage: null,
    lastCheckedAt: null
  },
  systemMetrics: {
    cpuPercent: 0,
    totalMemoryMb: 0,
    openAccountsCount: 0
  }
};

export default function App() {
  const [state, setState] = useState<AppState>(FALLBACK_STATE);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [chatByAccount, setChatByAccount] = useState<Record<string, CoachChatMessage[]>>({});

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
      setState((prev) => ({
        ...prev,
        layout: {
          ...prev.layout,
          ...patch,
          selectedAccountId:
            patch.activeTab && !WORKSPACE_SECTIONS.has(patch.activeTab)
              ? patch.activeTab
              : patch.selectedAccountId ?? prev.layout.selectedAccountId
        }
      }));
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

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    if (bridge) {
      void bridge.updateSettings(patch).then(setState);
    } else {
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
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

  const isGameView = !WORKSPACE_SECTIONS.has(state.layout.activeTab);
  const activeAccount =
    state.accounts.find((a) => a.config.id === state.layout.activeTab) ??
    state.accounts.find((a) => a.config.id === state.layout.selectedAccountId) ??
    state.accounts[0];

  const handleCopyText = (text: string) => {
    if (bridge) {
      void bridge.copyText(text);
    } else {
      void navigator.clipboard?.writeText(text);
    }
  };

  const handleUpdateAccount = (accountId: string, patch: Partial<AccountConfig>) => {
    if (bridge) {
      void bridge.updateAccountManual(accountId, patch).then(setState);
    } else {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.config.id === accountId ? { ...a, config: { ...a.config, ...patch } } : a
        )
      }));
    }
  };

  const handleUpdateChannelPref = (
    accountId: string,
    channelKey: string,
    patch: Partial<LiveChannelPreference>
  ) => {
    const acc = state.accounts.find((a) => a.config.id === accountId);
    if (!acc) return;
    const prevPrefs = acc.config.liveChannelPrefs ?? {};
    const nextPrefs: Record<string, LiveChannelPreference> = {
      ...prevPrefs,
      [channelKey]: {
        ...(prevPrefs[channelKey] ?? {}),
        ...patch
      }
    };
    handleUpdateAccount(accountId, { liveChannelPrefs: nextPrefs });
  };

  const handleUpdateLiveViewer = (patch: Partial<LiveViewerSettings>) => {
    handleUpdateSettings({
      liveViewer: {
        ...state.settings.liveViewer,
        ...patch
      }
    });
  };

  const handleOpenLiveChannel = (accountId: string, url: string, external: boolean) => {
    if (!bridge) return;
    void bridge.openLiveChannel(accountId, url, external).then((res) => {
      if (!res.ok && res.error) {
        setErrorBanner(res.error);
        setTimeout(() => setErrorBanner(null), 4000);
      }
    });
  };

  const handleAskCoach = async (
    accountId: string,
    question: string,
    history: CoachChatMessage[]
  ) => {
    if (!bridge) {
      return {
        content: 'Chat do Coach disponível no app desktop.',
        sources: [],
        engineLabel: 'Wiki Local'
      };
    }
    return await bridge.askCoach({ accountId, question, history });
  };

  const handleApplyUpdate = () => {
    if (!bridge) return;
    void bridge.applyUpdateNow().then((res) => {
      if (!res.ok && res.error) {
        setErrorBanner(res.error);
        setTimeout(() => setErrorBanner(null), 5000);
      }
    });
  };

  const activeAccountId = activeAccount?.config.id ?? state.accounts[0]?.config.id ?? 'acc-1';

  return (
    <div className="h-screen w-screen flex flex-col bg-canvas text-ink overflow-hidden">
      <TopBar
        accounts={state.accounts}
        activeAccount={activeAccount}
        isGameView={isGameView}
        layout={state.layout}
        theme={state.settings.theme}
        update={state.update}
        onSelectAccountContext={(accountId) => void setLayout({ selectedAccountId: accountId })}
        onToggleDrawer={() => void setLayout({ drawerOpen: !state.layout.drawerOpen })}
        onToggleTheme={handleToggleTheme}
        onApplyUpdate={handleApplyUpdate}
        onDeferUpdate={() => {
          if (bridge) void bridge.deferUpdate().then(setState);
        }}
        onOpenPokemonTab={() => void setLayout({ drawerOpen: true, drawerTab: 'pokemon' })}
        onReloadActive={() => {
          if (bridge && isGameView) {
            void bridge.reloadAccount(state.layout.activeTab);
          }
        }}
      />

      {errorBanner && (
        <div
          role="alert"
          style={{
            backgroundColor: 'var(--color-poke-soft)',
            color: 'var(--color-poke-ink)'
          }}
          className="border-b border-rule text-xs px-4 py-1.5 text-center font-medium shrink-0"
        >
          {errorBanner}
        </div>
      )}

      <div className="flex-1 flex min-h-0 relative">
        <Sidebar
          accounts={state.accounts}
          layout={state.layout}
          onSelectTab={(tab) => void setLayout({ activeTab: tab })}
          onAddAccount={() => void handleAddAccount()}
          onToggleCollapse={() =>
            void setLayout({ sidebarCollapsed: !state.layout.sidebarCollapsed })
          }
        />

        <main className="flex-1 min-w-0 h-full">
          {state.layout.activeTab === 'dashboard' && (
            <DashboardView
              accounts={state.accounts}
              systemMetrics={state.systemMetrics}
              onOpenAccount={(id) => void setLayout({ activeTab: id })}
              onAddAccount={() => void handleAddAccount()}
              onRemoveAccount={(id) => {
                if (bridge) void bridge.removeAccount(id).then(setState);
              }}
              onReloadAccount={(id) => {
                if (bridge) void bridge.reloadAccount(id);
              }}
              onUpdateAccount={handleUpdateAccount}
              onCopySummary={handleCopyText}
            />
          )}

          {state.layout.activeTab === 'activity' && (
            <ActivityPage
              accounts={state.accounts}
              onLoadLogs={() =>
                bridge
                  ? bridge.getAppLogs(200)
                  : Promise.resolve({ path: '', content: 'Disponível no app desktop.' })
              }
              onOpenLogsFolder={() => {
                if (bridge) void bridge.openLogsFolder();
              }}
              onCopyText={handleCopyText}
              onOpenPokemonInAccount={(accountId, sheet) => {
                if (bridge) {
                  void bridge.inspectManualPokemon(accountId, sheet).then(setState);
                }
                void setLayout({ activeTab: accountId, drawerOpen: true, drawerTab: 'pokemon' });
              }}
            />
          )}

          {state.layout.activeTab === 'auto' && activeAccount && (
            <AutoPage
              account={activeAccount}
              novatoMedianLevel={state.settings.novatoMedianLevel}
              onUpdateAccount={(patch) => handleUpdateAccount(activeAccount.config.id, patch)}
              onUpdateAutomation={(patch: Partial<AccountAutomationConfig>) => {
                if (bridge) {
                  void bridge.updateAutomation(activeAccount.config.id, patch).then(setState);
                }
              }}
              onTriggerManual={() => {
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
              onStartRoute={(routeId, options) => {
                if (bridge) {
                  void bridge
                    .startScriptRoute(activeAccount.config.id, routeId, options)
                    .then(setState);
                }
              }}
              onStopRoute={() => {
                if (bridge) {
                  void bridge.stopScriptRoute(activeAccount.config.id).then(setState);
                }
              }}
              onAdvanceRoute={() => {
                if (bridge) {
                  void bridge.advanceScriptRoute(activeAccount.config.id).then(setState);
                }
              }}
              onSelectHuntNow={(huntSlug, huntName) => {
                if (bridge) {
                  void bridge
                    .selectHuntNow(activeAccount.config.id, huntSlug, huntName)
                    .then(setState);
                }
              }}
              onApplyRoutePreset={(routeId, targetStoneType) => {
                if (bridge) {
                  void bridge
                    .applyRoutePreset(activeAccount.config.id, routeId, targetStoneType)
                    .then(setState);
                }
              }}
              onOpenAccountGame={(id) => void setLayout({ activeTab: id })}
            />
          )}

          {state.layout.activeTab === 'coach' && activeAccount && (
            <CoachPage
              account={activeAccount}
              aiConfig={state.settings.ai}
              novatoMedianLevel={state.settings.novatoMedianLevel}
              messages={chatByAccount[activeAccount.config.id] ?? []}
              onMessagesChange={(next) =>
                setChatByAccount((prev) => ({ ...prev, [activeAccount.config.id]: next }))
              }
              onAskCoach={(q, h) => handleAskCoach(activeAccount.config.id, q, h)}
              onUpdateAccount={(patch) => handleUpdateAccount(activeAccount.config.id, patch)}
              onOpenSettings={() => void setLayout({ activeTab: 'settings' })}
              onCopyText={handleCopyText}
            />
          )}

          {(state.layout.activeTab === 'twitch' || state.layout.activeTab === 'kick') &&
            activeAccount && (
              <LivePlatformPage
                platform={state.layout.activeTab}
                account={activeAccount}
                liveViewer={state.settings.liveViewer}
                onUpdateLiveViewer={handleUpdateLiveViewer}
                onUpdateChannelPref={(key, patch) =>
                  handleUpdateChannelPref(activeAccount.config.id, key, patch)
                }
                onOpenLiveChannel={(url, external) =>
                  handleOpenLiveChannel(activeAccount.config.id, url, external)
                }
                onOpenAccountGame={(id) => void setLayout({ activeTab: id })}
              />
            )}

          {state.layout.activeTab === 'settings' && (
            <SettingsPage
              settings={state.settings}
              update={state.update}
              selectedAccountId={activeAccount?.config.id ?? null}
              selectedAccountName={activeAccount?.config.name ?? 'Conta'}
              onSave={handleUpdateSettings}
              onSetAiApiKey={(plainKey) => {
                if (bridge) void bridge.setAiApiKey(plainKey).then(setState);
              }}
              onCheckForUpdates={() => {
                if (bridge) void bridge.checkForUpdates().then(setState);
              }}
              onApplyUpdate={handleApplyUpdate}
              onRequestDiagnostics={(accId) =>
                bridge ? bridge.requestDiagnostics(accId) : Promise.resolve(null)
              }
              onOpenActivityLogs={() => void setLayout({ activeTab: 'activity' })}
              onOpenLogsFolder={() => {
                if (bridge) void bridge.openLogsFolder();
              }}
            />
          )}

          {isGameView && (
            <div className="h-full w-full bg-wash flex flex-col items-center justify-center gap-3 text-xs text-muted">
              <PokeOrb size="lg" tone="live" />
              <span>Conectando {activeAccount?.config.name} ao PokeIdle...</span>
            </div>
          )}
        </main>

        {isGameView && state.layout.drawerOpen && activeAccount && (
          <CoachDrawer
            account={activeAccount}
            activeTab={state.layout.drawerTab}
            aiConfig={state.settings.ai}
            novatoMedianLevel={state.settings.novatoMedianLevel}
            chatMessages={chatByAccount[activeAccountId] ?? []}
            onChatMessagesChange={(next) =>
              setChatByAccount((prev) => ({ ...prev, [activeAccountId]: next }))
            }
            onChangeTab={(drawerTab: DrawerTab) => void setLayout({ drawerTab })}
            onUpdateAccount={(patch) => handleUpdateAccount(activeAccount.config.id, patch)}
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
            onOpenLiveChannel={(url, external) =>
              handleOpenLiveChannel(activeAccount.config.id, url, external)
            }
            onAskCoach={(q, h) => handleAskCoach(activeAccount.config.id, q, h)}
            onOpenSettings={() => void setLayout({ activeTab: 'settings' })}
            onInspectManualPokemon={(sheet: ParsedPokemonSheet) => {
              if (bridge) {
                void bridge.inspectManualPokemon(activeAccount.config.id, sheet).then(setState);
              }
            }}
            onCopyText={handleCopyText}
          />
        )}
      </div>

      <StatusFooter
        accounts={state.accounts}
        metrics={state.systemMetrics}
        update={state.update}
        onOpenActivity={() => void setLayout({ activeTab: 'activity' })}
        onOpenSettings={() => void setLayout({ activeTab: 'settings' })}
      />
    </div>
  );
}
