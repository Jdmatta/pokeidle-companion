import { contextBridge, ipcRenderer } from 'electron';
import {
  AccountAutomationConfig,
  AccountConfig,
  AppSettings,
  AppState,
  CoachChatMessage,
  ParsedPokemonSheet,
  PokemonType,
  ScriptRouteId,
  ShellLayout
} from '../core/types';

export interface DomSnapshot {
  accountId: string;
  url: string;
  wsConnected?: boolean;
  catalogItemsMapped?: number;
  catalogHuntsCount?: number;
  wsGold?: number | null;
  wsHuntSlug?: string | null;
  wsNoCentro?: boolean | null;
  bodyPreview: string;
  modalCount: number;
  modalPreviews: string[];
}

export interface PokeIdleShellApi {
  getInitialState: () => Promise<AppState>;
  setLayout: (layout: Partial<ShellLayout>) => Promise<ShellLayout>;
  setModalOverlayOpen: (open: boolean) => Promise<void>;
  addAccount: (name?: string) => Promise<AppState>;
  renameAccount: (id: string, name: string) => Promise<AppState>;
  removeAccount: (id: string) => Promise<AppState>;
  reloadAccount: (id: string) => Promise<void>;
  updateAccountManual: (id: string, patch: Partial<AccountConfig>) => Promise<AppState>;
  updateAutomation: (
    accountId: string,
    patch: Partial<AccountAutomationConfig>
  ) => Promise<AppState>;
  triggerManualRecovery: (accountId: string) => Promise<AppState>;
  triggerManualBuy: (accountId: string) => Promise<AppState>;
  resetDeathLoop: (accountId: string) => Promise<AppState>;
  startScriptRoute: (
    accountId: string,
    routeId: ScriptRouteId,
    options?: { autoScaleEnabled?: boolean; targetStoneType?: PokemonType | null }
  ) => Promise<AppState>;
  stopScriptRoute: (accountId: string) => Promise<AppState>;
  advanceScriptRoute: (accountId: string) => Promise<AppState>;
  selectHuntNow: (accountId: string, huntSlug: string, huntName: string) => Promise<AppState>;
  applyRoutePreset: (
    accountId: string,
    routeId: ScriptRouteId,
    targetStoneType?: PokemonType | null
  ) => Promise<AppState>;
  inspectManualPokemon: (accountId: string, sheet: ParsedPokemonSheet) => Promise<AppState>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<AppState>;
  copyText: (text: string) => Promise<boolean>;
  requestDiagnostics: (accountId: string) => Promise<DomSnapshot | null>;
  getAppLogs: (maxLines?: number) => Promise<{ path: string; content: string }>;
  openLogsFolder: () => Promise<boolean>;
  checkForUpdates: () => Promise<AppState>;
  applyUpdateNow: () => Promise<{ ok: boolean; error?: string }>;
  deferUpdate: () => Promise<AppState>;
  openLiveChannel: (
    accountId: string,
    url: string,
    external?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  setAiApiKey: (plainKey: string) => Promise<AppState>;
  askCoach: (payload: {
    accountId: string;
    question: string;
    history: CoachChatMessage[];
  }) => Promise<{ content: string; sources: string[]; engineLabel: string }>;
  quitApp: () => Promise<void>;
  onStateUpdate: (cb: (state: AppState) => void) => () => void;
  onPokemonInspected: (
    cb: (payload: { accountId: string; sheet: ParsedPokemonSheet }) => void
  ) => () => void;
}

const api: PokeIdleShellApi = {
  getInitialState: () => ipcRenderer.invoke('shell:get-state'),
  setLayout: (layout) => ipcRenderer.invoke('shell:set-layout', layout),
  setModalOverlayOpen: (open) => ipcRenderer.invoke('shell:set-modal-overlay', open),
  addAccount: (name) => ipcRenderer.invoke('shell:add-account', name),
  renameAccount: (id, name) => ipcRenderer.invoke('shell:rename-account', id, name),
  removeAccount: (id) => ipcRenderer.invoke('shell:remove-account', id),
  reloadAccount: (id) => ipcRenderer.invoke('shell:reload-account', id),
  updateAccountManual: (id, patch) => ipcRenderer.invoke('shell:update-account', id, patch),
  updateAutomation: (accountId, patch) =>
    ipcRenderer.invoke('shell:update-automation', accountId, patch),
  triggerManualRecovery: (accountId) =>
    ipcRenderer.invoke('shell:trigger-manual-recovery', accountId),
  triggerManualBuy: (accountId) =>
    ipcRenderer.invoke('shell:trigger-manual-buy', accountId),
  resetDeathLoop: (accountId) => ipcRenderer.invoke('shell:reset-death-loop', accountId),
  startScriptRoute: (accountId, routeId, options) =>
    ipcRenderer.invoke('shell:start-script-route', accountId, routeId, options),
  stopScriptRoute: (accountId) => ipcRenderer.invoke('shell:stop-script-route', accountId),
  advanceScriptRoute: (accountId) => ipcRenderer.invoke('shell:advance-script-route', accountId),
  selectHuntNow: (accountId, huntSlug, huntName) =>
    ipcRenderer.invoke('shell:select-hunt-now', accountId, huntSlug, huntName),
  applyRoutePreset: (accountId, routeId, targetStoneType) =>
    ipcRenderer.invoke('shell:apply-route-preset', accountId, routeId, targetStoneType),
  inspectManualPokemon: (accountId, sheet) =>
    ipcRenderer.invoke('shell:inspect-manual-pokemon', accountId, sheet),
  updateSettings: (patch) => ipcRenderer.invoke('shell:update-settings', patch),
  copyText: (text) => ipcRenderer.invoke('shell:copy-text', text),
  requestDiagnostics: (accountId) => ipcRenderer.invoke('shell:request-diagnostics', accountId),
  getAppLogs: (maxLines = 120) => ipcRenderer.invoke('shell:get-logs', maxLines),
  openLogsFolder: () => ipcRenderer.invoke('shell:open-logs-folder'),
  checkForUpdates: () => ipcRenderer.invoke('shell:check-update'),
  applyUpdateNow: () => ipcRenderer.invoke('shell:apply-update'),
  deferUpdate: () => ipcRenderer.invoke('shell:defer-update'),
  openLiveChannel: (accountId, url, external = false) =>
    ipcRenderer.invoke('shell:open-live-channel', accountId, url, external),
  setAiApiKey: (plainKey) => ipcRenderer.invoke('shell:set-ai-api-key', plainKey),
  askCoach: (payload) => ipcRenderer.invoke('shell:ask-coach', payload),
  quitApp: () => ipcRenderer.invoke('shell:quit-app'),
  onStateUpdate: (cb) => {
    const handler = (_event: unknown, state: AppState) => cb(state);
    ipcRenderer.on('shell:state-updated', handler);
    return () => ipcRenderer.removeListener('shell:state-updated', handler);
  },
  onPokemonInspected: (cb) => {
    const handler = (
      _event: unknown,
      payload: { accountId: string; sheet: ParsedPokemonSheet }
    ) => cb(payload);
    ipcRenderer.on('shell:pokemon-inspected', handler);
    return () => ipcRenderer.removeListener('shell:pokemon-inspected', handler);
  }
};

contextBridge.exposeInMainWorld('pokeidleShell', api);
