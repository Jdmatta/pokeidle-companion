import {
  BrowserWindow,
  Notification,
  WebContentsView,
  ipcMain,
  shell
} from 'electron';
import path from 'node:path';
import {
  AccountConfig,
  AccountRuntimeState,
  AccountTelemetry,
  AppSettings,
  AppState,
  ParsedPokemonSheet,
  ShellLayout
} from '../core/types';
import { AppStore } from './store';

export const TOP_BAR_HEIGHT = 44;
export const DRAWER_WIDTH = 352;

const ALLOWED_ORIGINS = new Set([
  'pokeidle.io',
  'www.pokeidle.io',
  'pokeidleguide.io',
  'www.pokeidleguide.io',
  'hubzy.io',
  'www.hubzy.io',
  'idlehub.io',
  'www.idlehub.io',
  'accounts.google.com',
  'discord.com',
  'discordapp.com',
  'id.twitch.tv',
  'www.twitch.tv',
  'twitch.tv',
  'kick.com'
]);

function isAllowedNavigationUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_ORIGINS.has(host)) return true;
    if (host.endsWith('.pokeidle.io')) return true;
    return false;
  } catch {
    return false;
  }
}

function emptyTelemetry(): AccountTelemetry {
  return {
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
  };
}

export class WindowManager {
  private mainWindow: BrowserWindow | null = null;
  private views = new Map<string, WebContentsView>();
  private runtimeMap = new Map<string, AccountRuntimeState>();
  private layout: ShellLayout = {
    activeTab: 'dashboard',
    drawerOpen: true,
    drawerTab: 'coach'
  };
  private modalOverlayOpen = false;
  private isQuitting = false;
  private notifiedTrayOnce = false;
  private pendingDiagResolvers = new Map<number, (data: unknown) => void>();

  constructor(
    private readonly store: AppStore,
    private readonly options: {
      shellPreloadPath: string;
      gameObserverPreloadPath: string;
      rendererHtmlPath: string;
      devServerUrl?: string;
      iconPath: string;
    }
  ) {
    const cfg = this.store.getConfig();
    for (const acc of cfg.accounts) {
      this.runtimeMap.set(acc.id, {
        config: acc,
        telemetry: emptyTelemetry(),
        lastPokemon: null,
        pokemonHistory: [],
        status: 'idle',
        isLoaded: false
      });
    }
    if (cfg.accounts.length > 0) {
      this.layout.activeTab = cfg.accounts[0].id;
    }
  }

  public setQuitting(quitting: boolean): void {
    this.isQuitting = quitting;
  }

  public createMainWindow(hidden = false): BrowserWindow {
    const win = new BrowserWindow({
      width: 1380,
      height: 860,
      minWidth: 1040,
      minHeight: 680,
      show: !hidden,
      backgroundColor: '#090914',
      icon: this.options.iconPath,
      title: 'PokeIdle Companion',
      autoHideMenuBar: true,
      titleBarStyle: 'hidden',
      titleBarOverlay: {
        color: '#0c0c1a',
        symbolColor: '#94a3b8',
        height: TOP_BAR_HEIGHT
      },
      webPreferences: {
        preload: this.options.shellPreloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    });

    this.mainWindow = win;

    win.on('close', (event) => {
      const settings = this.store.getConfig().settings;
      if (!this.isQuitting && settings.minimizeToTray) {
        event.preventDefault();
        win.hide();
        if (!this.notifiedTrayOnce && Notification.isSupported()) {
          this.notifiedTrayOnce = true;
          new Notification({
            title: 'PokeIdle Companion ativo em segundo plano',
            body: 'Suas contas continuam caçando na bandeja. Clique com o botão direito no ícone para sair de verdade.'
          }).show();
        }
      }
    });

    win.on('resize', () => this.updateViewBounds());
    win.on('maximize', () => this.updateViewBounds());
    win.on('unmaximize', () => this.updateViewBounds());

    win.webContents.on('before-input-event', (_event, input) => {
      this.handleShortcut(input);
    });

    if (this.options.devServerUrl) {
      void win.loadURL(this.options.devServerUrl);
    } else {
      void win.loadFile(this.options.rendererHtmlPath);
    }

    // Spawn views for all configured accounts immediately so background hunting starts
    if (!hidden) {
      for (const acc of this.store.getConfig().accounts) {
        this.ensureAccountView(acc);
      }
      this.updateViewBounds();
    }

    return win;
  }

  public showMainWindow(): void {
    if (!this.mainWindow) return;
    if (this.mainWindow.isMinimized()) this.mainWindow.restore();
    this.mainWindow.show();
    this.mainWindow.focus();
    this.updateViewBounds();
  }

  public reloadActiveAccount(): void {
    if (this.layout.activeTab === 'dashboard') return;
    const view = this.views.get(this.layout.activeTab);
    if (view) {
      view.webContents.reload();
    }
  }

  public getAppState(): AppState {
    const cfg = this.store.getConfig();
    const accounts = cfg.accounts.map((acc) => {
      const rt = this.runtimeMap.get(acc.id);
      return (
        rt ?? {
          config: acc,
          telemetry: emptyTelemetry(),
          lastPokemon: null,
          pokemonHistory: [],
          status: 'idle' as const,
          isLoaded: false
        }
      );
    });
    return {
      accounts,
      settings: cfg.settings,
      layout: { ...this.layout }
    };
  }

  private broadcastState(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    this.mainWindow.webContents.send('shell:state-updated', this.getAppState());
  }

  private handleShortcut(input: Electron.Input): void {
    if (input.type !== 'keyDown') return;
    const key = input.key.toLowerCase();
    if ((input.control || input.meta) && key === 'h') {
      this.layout.drawerOpen = !this.layout.drawerOpen;
      this.updateViewBounds();
      this.broadcastState();
    } else if ((input.control || input.meta) && key === 'q') {
      this.isQuitting = true;
      this.mainWindow?.close();
    }
  }

  private ensureAccountView(acc: AccountConfig): WebContentsView {
    const existing = this.views.get(acc.id);
    if (existing) return existing;

    const view = new WebContentsView({
      webPreferences: {
        partition: `persist:pokeidle-${acc.id}`,
        preload: this.options.gameObserverPreloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    });

    view.webContents.setBackgroundThrottling(false);

    view.webContents.on('before-input-event', (_event, input) => {
      this.handleShortcut(input);
    });

    view.webContents.on('will-navigate', (event, url) => {
      if (!isAllowedNavigationUrl(url)) {
        event.preventDefault();
        if (url.startsWith('https://') || url.startsWith('http://')) {
          void shell.openExternal(url);
        }
      }
    });

    view.webContents.setWindowOpenHandler(({ url }) => {
      if (isAllowedNavigationUrl(url) && /accounts\.google\.com|discord\.com|twitch\.tv|kick\.com/i.test(url)) {
        return { action: 'allow' };
      }
      if (url.startsWith('https://') || url.startsWith('http://')) {
        void shell.openExternal(url);
      }
      return { action: 'deny' };
    });

    view.webContents.on('did-finish-load', () => {
      const rt = this.runtimeMap.get(acc.id);
      if (rt) {
        rt.isLoaded = true;
        if (rt.status === 'idle') rt.status = 'hunting';
        this.broadcastState();
      }
    });

    this.views.set(acc.id, view);
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.contentView.addChildView(view);
    }

    const url = this.store.getConfig().settings.pokeidleUrl || 'https://pokeidle.io';
    void view.webContents.loadURL(url);
    return view;
  }

  private updateViewBounds(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    const [contentWidth, contentHeight] = this.mainWindow.getContentSize();
    const drawerW = this.layout.drawerOpen ? DRAWER_WIDTH : 0;
    const viewWidth = Math.max(320, contentWidth - drawerW);
    const viewHeight = Math.max(200, contentHeight - TOP_BAR_HEIGHT);

    for (const [accId, view] of this.views.entries()) {
      const shouldShow =
        !this.modalOverlayOpen &&
        this.layout.activeTab !== 'dashboard' &&
        this.layout.activeTab === accId;
      view.setVisible(shouldShow);
      if (shouldShow) {
        view.setBounds({
          x: 0,
          y: TOP_BAR_HEIGHT,
          width: viewWidth,
          height: viewHeight
        });
      }
    }
  }

  public registerIpcHandlers(onQuitRequested: () => void): void {
    ipcMain.on('game:pokemon-inspected', (event, payload: { sheet: ParsedPokemonSheet }) => {
      const accountId = this.findAccountIdByWebContentsId(event.sender.id);
      if (!accountId || !payload?.sheet) return;

      const rt = this.runtimeMap.get(accountId);
      if (!rt) return;

      rt.lastPokemon = payload.sheet;
      rt.pokemonHistory = [payload.sheet, ...rt.pokemonHistory].slice(0, 6);

      if (payload.sheet.types.length > 0) {
        try {
          rt.config = this.store.updateAccount(accountId, {
            activePokemonTypes: payload.sheet.types
          });
        } catch {
          // ignore
        }
      }

      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send('shell:pokemon-inspected', {
          accountId,
          sheet: payload.sheet
        });
      }
      this.broadcastState();
    });

    ipcMain.on('game:telemetry', (event, partial: Partial<AccountTelemetry>) => {
      const accountId = this.findAccountIdByWebContentsId(event.sender.id);
      if (!accountId || !partial) return;

      const rt = this.runtimeMap.get(accountId);
      if (!rt) return;

      const prevStatus = rt.status;
      rt.telemetry = { ...rt.telemetry, ...partial, updatedAt: Date.now() };
      if (partial.trainerLevel && partial.trainerLevel !== rt.config.manualLevel) {
        try {
          rt.config = this.store.updateAccount(accountId, {
            manualLevel: partial.trainerLevel
          });
        } catch {
          // ignore
        }
      }

      rt.status = rt.telemetry.disconnected
        ? 'disconnected'
        : rt.telemetry.inPokemonCenter
          ? 'center'
          : rt.isLoaded
            ? 'hunting'
            : 'idle';

      if (
        this.store.getConfig().settings.alertNotifications &&
        Notification.isSupported() &&
        prevStatus !== rt.status &&
        (rt.status === 'center' || rt.status === 'disconnected')
      ) {
        new Notification({
          title: `${rt.config.name}: ${rt.status === 'disconnected' ? 'Desconectada' : 'Centro Pokémon'}`,
          body:
            rt.status === 'disconnected'
              ? 'Sessão pausada — clique para reconectar antes dos 90s.'
              : 'Seu time caiu e voltou ao Centro Pokémon.'
        }).show();
      }

      this.broadcastState();
    });

    ipcMain.on('game:dom-snapshot-reply', (event, data) => {
      const resolver = this.pendingDiagResolvers.get(event.sender.id);
      if (resolver) {
        this.pendingDiagResolvers.delete(event.sender.id);
        resolver(data);
      }
    });

    ipcMain.handle('shell:get-state', () => this.getAppState());

    ipcMain.handle('shell:set-layout', (_e, patch: Partial<ShellLayout>) => {
      this.layout = { ...this.layout, ...patch };
      this.updateViewBounds();
      this.broadcastState();
      return this.layout;
    });

    ipcMain.handle('shell:set-modal-overlay', (_e, open: boolean) => {
      this.modalOverlayOpen = Boolean(open);
      this.updateViewBounds();
    });

    ipcMain.handle('shell:add-account', (_e, name?: string) => {
      const acc = this.store.addAccount(name);
      this.runtimeMap.set(acc.id, {
        config: acc,
        telemetry: emptyTelemetry(),
        lastPokemon: null,
        pokemonHistory: [],
        status: 'idle',
        isLoaded: false
      });
      this.ensureAccountView(acc);
      this.layout.activeTab = acc.id;
      this.updateViewBounds();
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle('shell:rename-account', (_e, id: string, name: string) => {
      const updated = this.store.updateAccount(id, { name });
      const rt = this.runtimeMap.get(id);
      if (rt) rt.config = updated;
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle('shell:remove-account', (_e, id: string) => {
      const nextCfg = this.store.removeAccount(id);
      const view = this.views.get(id);
      if (view) {
        if (this.mainWindow && !this.mainWindow.isDestroyed()) {
          this.mainWindow.contentView.removeChildView(view);
        }
        view.webContents.close();
        this.views.delete(id);
      }
      this.runtimeMap.delete(id);
      if (this.layout.activeTab === id) {
        this.layout.activeTab = nextCfg.accounts[0]?.id ?? 'dashboard';
      }
      this.updateViewBounds();
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle('shell:reload-account', (_e, id: string) => {
      const view = this.views.get(id);
      if (view) view.webContents.reload();
    });

    ipcMain.handle('shell:update-account', (_e, id: string, patch: Partial<AccountConfig>) => {
      const updated = this.store.updateAccount(id, patch);
      const rt = this.runtimeMap.get(id);
      if (rt) rt.config = updated;
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle(
      'shell:inspect-manual-pokemon',
      (_e, accountId: string, sheet: ParsedPokemonSheet) => {
        const rt = this.runtimeMap.get(accountId);
        if (rt) {
          rt.lastPokemon = sheet;
          rt.pokemonHistory = [sheet, ...rt.pokemonHistory].slice(0, 6);
        }
        this.broadcastState();
        return this.getAppState();
      }
    );

    ipcMain.handle('shell:update-settings', (_e, patch: Partial<AppSettings>) => {
      const prevUrl = this.store.getConfig().settings.pokeidleUrl;
      const next = this.store.updateSettings(patch);
      if (next.pokeidleUrl !== prevUrl) {
        for (const view of this.views.values()) {
          void view.webContents.loadURL(next.pokeidleUrl);
        }
      }
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle('shell:copy-text', async (_e, text: string) => {
      const { clipboard } = await import('electron');
      clipboard.writeText(String(text ?? ''));
      return true;
    });

    ipcMain.handle('shell:request-diagnostics', async (_e, accountId: string) => {
      const view = this.views.get(accountId);
      if (!view) return null;
      const wcId = view.webContents.id;

      return await new Promise((resolve) => {
        const timer = setTimeout(() => {
          this.pendingDiagResolvers.delete(wcId);
          resolve(null);
        }, 1500);

        this.pendingDiagResolvers.set(wcId, (data) => {
          clearTimeout(timer);
          resolve({ accountId, ...(data as object) });
        });

        view.webContents.send('game:request-dom-snapshot');
      });
    });

    ipcMain.handle('shell:quit-app', () => {
      onQuitRequested();
    });
  }

  private findAccountIdByWebContentsId(wcId: number): string | null {
    for (const [accId, view] of this.views.entries()) {
      if (view.webContents.id === wcId) return accId;
    }
    return null;
  }

  public getRendererPreloadDirectory(): string {
    return path.dirname(this.options.shellPreloadPath);
  }
}
