import {
  BrowserWindow,
  Notification,
  WebContentsView,
  app,
  ipcMain,
  safeStorage,
  shell
} from 'electron';
import path from 'node:path';
import {
  buildBuyOnlyPlan,
  createInitialAutomationRuntime,
  evaluateRecoveryTrigger,
  RecoveryStep
} from '../core/automation/recovery-machine';
import { isInvalidHuntLabel } from '../core/automation/protocol-mapper';
import { generateRouteById } from '../core/automation/route-planner';
import {
  createInitialRouteRuntime,
  createStartedRouteRuntime,
  evaluateRouteTick
} from '../core/automation/route-runner';
import { AppLogger } from '../core/logger';
import {
  getActiveLiveBonusSummary,
  isAllowedLiveStreamUrl
} from '../core/wiki/lives';
import {
  AccountAutomationConfig,
  AccountConfig,
  AccountRuntimeState,
  AccountTelemetry,
  AppSettings,
  AppState,
  AutomationLogEntry,
  CoachChatMessage,
  HuntCatalogEntry,
  ParsedPokemonSheet,
  PokemonType,
  ScriptRouteId,
  ShellLayout,
  SystemMetrics,
  ThemeMode,
  UpdateState
} from '../core/types';
import { PortableAutoUpdater } from './auto-updater';
import { askCoachAgent } from './coach-agent';
import { AppStore } from './store';

export const TOP_BAR_HEIGHT = 38;
export const FOOTER_HEIGHT = 26;
export const SIDEBAR_WIDTH_OPEN = 216;
export const SIDEBAR_WIDTH_COLLAPSED = 56;
export const DRAWER_WIDTH = 372;

const WORKSPACE_SECTIONS = new Set([
  'dashboard',
  'activity',
  'auto',
  'coach',
  'twitch',
  'kick',
  'settings'
]);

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
  };
}

function pushLog(
  rt: AccountRuntimeState,
  level: AutomationLogEntry['level'],
  message: string
): void {
  const entry: AutomationLogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    level,
    message
  };
  rt.automationRuntime.logs = [entry, ...rt.automationRuntime.logs].slice(0, 25);
}

export class WindowManager {
  private mainWindow: BrowserWindow | null = null;
  private views = new Map<string, WebContentsView>();
  private liveWindows = new Map<string, BrowserWindow>();
  private alertedLiveKeys = new Set<string>();
  private liveAlertTimer: ReturnType<typeof setInterval> | null = null;
  private metricsTimer: ReturnType<typeof setInterval> | null = null;
  private routeTimer: ReturnType<typeof setInterval> | null = null;
  private systemMetrics: SystemMetrics = {
    cpuPercent: 0,
    totalMemoryMb: 0,
    openAccountsCount: 0
  };
  private runtimeMap = new Map<string, AccountRuntimeState>();
  private layout: ShellLayout = {
    activeTab: 'dashboard',
    selectedAccountId: 'acc-1',
    sidebarCollapsed: false,
    drawerOpen: true,
    drawerTab: 'coach'
  };
  private modalOverlayOpen = false;
  private isQuitting = false;
  private notifiedTrayOnce = false;
  private pendingDiagResolvers = new Map<number, (data: unknown) => void>();
  private updater: PortableAutoUpdater | null = null;
  private updateState: UpdateState = {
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
  };

  constructor(
    private readonly store: AppStore,
    private readonly options: {
      shellPreloadPath: string;
      gameObserverPreloadPath: string;
      rendererHtmlPath: string;
      devServerUrl?: string;
      iconPath: string;
      logger?: AppLogger;
    }
  ) {
    const cfg = this.store.getConfig();
    for (const acc of cfg.accounts) {
      this.runtimeMap.set(acc.id, {
        config: acc,
        telemetry: emptyTelemetry(),
        automationRuntime: createInitialAutomationRuntime(),
        lastPokemon: null,
        pokemonHistory: [],
        status: 'idle',
        isLoaded: false,
        memoryMb: null
      });
    }
    if (cfg.accounts.length > 0) {
      this.layout.activeTab = cfg.accounts[0].id;
      this.layout.selectedAccountId = cfg.accounts[0].id;
    }
  }

  public setQuitting(quitting: boolean): void {
    this.isQuitting = quitting;
    if (quitting) {
      if (this.liveAlertTimer) {
        clearInterval(this.liveAlertTimer);
        this.liveAlertTimer = null;
      }
      if (this.metricsTimer) {
        clearInterval(this.metricsTimer);
        this.metricsTimer = null;
      }
      if (this.routeTimer) {
        clearInterval(this.routeTimer);
        this.routeTimer = null;
      }
      for (const win of this.liveWindows.values()) {
        if (!win.isDestroyed()) win.destroy();
      }
      this.liveWindows.clear();
    }
  }

  private sampleSystemMetrics(): void {
    try {
      const metrics = app.getAppMetrics();
      let cpu = 0;
      let totalKb = 0;
      const memByPid = new Map<number, number>();
      for (const m of metrics) {
        cpu += m.cpu?.percentCPUUsage ?? 0;
        const workingKb = m.memory?.workingSetSize ?? 0;
        totalKb += workingKb;
        memByPid.set(m.pid, Math.round(workingKb / 1024));
      }

      for (const [accId, view] of this.views.entries()) {
        const rt = this.runtimeMap.get(accId);
        if (!rt) continue;
        try {
          const pid = view.webContents.getOSProcessId();
          rt.memoryMb = memByPid.get(pid) ?? rt.memoryMb;
        } catch {
          // ignore
        }
      }

      this.systemMetrics = {
        cpuPercent: Number(Math.min(100, cpu).toFixed(1)),
        totalMemoryMb: Math.round(totalKb / 1024),
        openAccountsCount: this.views.size
      };
      this.broadcastState();
    } catch {
      // ignore metrics sampling errors
    }
  }

  private checkLiveBonusAlerts(): void {
    if (!this.store.getConfig().settings.alertNotifications || !Notification.isSupported()) {
      return;
    }
    const now = Date.now();
    for (const rt of this.runtimeMap.values()) {
      const summary = getActiveLiveBonusSummary(rt.telemetry.liveBonuses, now);
      for (const item of summary.expiringSoon) {
        const dedupeKey = `${rt.config.id}:${item.key}`;
        if (this.alertedLiveKeys.has(dedupeKey)) continue;
        this.alertedLiveKeys.add(dedupeKey);
        const mins = Math.max(1, Math.ceil(item.remainingMs / 60_000));
        const platLabel = item.platform === 'twitch' ? 'Twitch' : 'Kick';
        const kindLabel =
          item.kind === 'xp' ? '+15% XP' : item.kind === 'captura' ? '+15% Captura' : '+15% Shiny';
        new Notification({
          title: `${rt.config.name}: Bônus ${platLabel} (${kindLabel}) acaba em ${mins} min`,
          body: 'Abra a aba Lives para ver os streamers oficiais ao vivo e renovar seus pontos.'
        }).show();
      }
    }
  }

  private openLiveChannelWindow(
    accountId: string,
    url: string,
    external = false
  ): { ok: boolean; error?: string } {
    if (!isAllowedLiveStreamUrl(url)) {
      return { ok: false, error: 'URL de live fora dos domínios oficiais da Twitch/Kick.' };
    }
    if (external) {
      void shell.openExternal(url);
      return { ok: true };
    }

    const rt = this.runtimeMap.get(accountId);
    const accName = rt?.config.name ?? accountId;
    const viewerCfg = this.store.getConfig().settings.liveViewer;
    const existing = this.liveWindows.get(accountId);
    if (existing && !existing.isDestroyed()) {
      if (existing.isMinimized()) existing.restore();
      existing.webContents.setAudioMuted(viewerCfg.muted);
      existing.show();
      existing.focus();
      void existing.loadURL(url);
      return { ok: true };
    }

    const isDark = this.store.getConfig().settings.theme === 'dark';
    const liveWin = new BrowserWindow({
      width: viewerCfg.compactMode ? 680 : 1040,
      height: viewerCfg.compactMode ? 430 : 680,
      minWidth: 480,
      minHeight: 320,
      backgroundColor: isDark ? '#101013' : '#ffffff',
      icon: this.options.iconPath,
      title: `Live (${accName}) — PokeIdle Companion`,
      autoHideMenuBar: true,
      webPreferences: {
        partition: `persist:pokeidle-${accountId}`,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    });

    liveWin.webContents.setBackgroundThrottling(false);
    liveWin.webContents.setAudioMuted(viewerCfg.muted);
    liveWin.on('closed', () => {
      if (this.liveWindows.get(accountId) === liveWin) {
        this.liveWindows.delete(accountId);
      }
    });

    this.liveWindows.set(accountId, liveWin);
    void liveWin.loadURL(url);
    return { ok: true };
  }

  public attachUpdater(updater: PortableAutoUpdater): void {
    this.updater = updater;
    this.updateState = updater.getState();
    this.broadcastState();
  }

  public setUpdateState(next: UpdateState): void {
    this.updateState = next;
    this.broadcastState();
  }

  private applyWindowTheme(theme: ThemeMode): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    const isDark = theme === 'dark';
    this.mainWindow.setBackgroundColor(isDark ? '#101013' : '#ffffff');
    try {
      this.mainWindow.setTitleBarOverlay({
        color: isDark ? '#101013' : '#ffffff',
        symbolColor: isDark ? '#e8e8ee' : '#161615',
        height: TOP_BAR_HEIGHT
      });
    } catch {
      // ignore on platforms without titleBarOverlay support
    }
  }

  public createMainWindow(hidden = false): BrowserWindow {
    const theme = this.store.getConfig().settings.theme;
    const isDark = theme === 'dark';

    const win = new BrowserWindow({
      width: 1420,
      height: 880,
      minWidth: 1060,
      minHeight: 680,
      show: !hidden,
      backgroundColor: isDark ? '#101013' : '#ffffff',
      icon: this.options.iconPath,
      title: 'PokeIdle Companion',
      autoHideMenuBar: true,
      titleBarStyle: 'hidden',
      titleBarOverlay: {
        color: isDark ? '#101013' : '#ffffff',
        symbolColor: isDark ? '#e8e8ee' : '#161615',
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

    win.webContents.on('render-process-gone', (_event, details) => {
      this.options.logger?.error('renderer', 'Main window renderer process gone', {
        reason: details.reason,
        exitCode: details.exitCode
      });
    });

    if (this.options.devServerUrl) {
      void win.loadURL(this.options.devServerUrl);
    } else {
      void win.loadFile(this.options.rendererHtmlPath);
    }

    if (!hidden) {
      for (const acc of this.store.getConfig().accounts) {
        this.ensureAccountView(acc);
      }
      this.updateViewBounds();
      if (!this.liveAlertTimer) {
        this.liveAlertTimer = setInterval(() => this.checkLiveBonusAlerts(), 60_000);
      }
      if (!this.metricsTimer) {
        this.sampleSystemMetrics();
        this.metricsTimer = setInterval(() => this.sampleSystemMetrics(), 5_000);
      }
      if (!this.routeTimer) {
        this.routeTimer = setInterval(() => this.tickScriptRoutes(), 5_000);
      }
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
    const targetId = WORKSPACE_SECTIONS.has(this.layout.activeTab)
      ? this.layout.selectedAccountId
      : this.layout.activeTab;
    const view = this.views.get(targetId);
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
          automationRuntime: createInitialAutomationRuntime(),
          lastPokemon: null,
          pokemonHistory: [],
          status: 'idle' as const,
          isLoaded: false,
          memoryMb: null
        }
      );
    });
    return {
      accounts,
      settings: cfg.settings,
      layout: { ...this.layout },
      update: { ...this.updateState },
      systemMetrics: { ...this.systemMetrics }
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
      if (
        isAllowedNavigationUrl(url) &&
        /accounts\.google\.com|discord\.com|twitch\.tv|kick\.com/i.test(url)
      ) {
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
    const sidebarW = this.layout.sidebarCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_OPEN;
    const isGameTab = !WORKSPACE_SECTIONS.has(this.layout.activeTab);
    const drawerW = isGameTab && this.layout.drawerOpen ? DRAWER_WIDTH : 0;
    const viewWidth = Math.max(320, contentWidth - sidebarW - drawerW);
    const viewHeight = Math.max(200, contentHeight - TOP_BAR_HEIGHT - FOOTER_HEIGHT);

    for (const [accId, view] of this.views.entries()) {
      const shouldShow =
        !this.modalOverlayOpen &&
        isGameTab &&
        this.layout.activeTab === accId;
      view.setVisible(shouldShow);
      if (shouldShow) {
        view.setBounds({
          x: sidebarW,
          y: TOP_BAR_HEIGHT,
          width: viewWidth,
          height: viewHeight
        });
      }
    }
  }

  private maybeRunRecovery(accountId: string, forceManual = false): void {
    const rt = this.runtimeMap.get(accountId);
    const view = this.views.get(accountId);
    if (!rt || !view) return;

    const decision = evaluateRecoveryTrigger({
      now: Date.now(),
      inPokemonCenter: forceManual ? true : rt.telemetry.inPokemonCenter,
      currentGold: rt.telemetry.currentGold,
      inventory: rt.telemetry.inventory,
      config: forceManual
        ? { ...rt.config.automation, autoRecoverEnabled: true }
        : rt.config.automation,
      runtime: forceManual
        ? { ...rt.automationRuntime, lastRunAt: 0, phase: 'idle' }
        : rt.automationRuntime
    });

    if (decision.reason === 'death_loop_paused') {
      rt.automationRuntime.phase = 'paused_loop';
      rt.automationRuntime.recentDeathTimestamps = decision.recentDeaths;
      pushLog(rt, 'warn', decision.skippedReasons[0] ?? 'Loop de mortes detectado — automação pausada.');
      if (this.store.getConfig().settings.alertNotifications && Notification.isSupported()) {
        new Notification({
          title: `${rt.config.name}: Automação pausada (loop de mortes)`,
          body: 'Muitas mortes seguidas em 5 min. Verifique sua hunt ou poções antes de reativar.'
        }).show();
      }
      this.broadcastState();
      return;
    }

    if (!decision.shouldRun || decision.steps.length === 0) {
      return;
    }

    rt.automationRuntime.phase = 'healing';
    rt.automationRuntime.lastRunAt = Date.now();
    if (!forceManual) {
      rt.automationRuntime.recentDeathTimestamps = decision.recentDeaths;
    }
    for (const note of decision.skippedReasons) {
      pushLog(rt, 'info', note);
    }
    pushLog(
      rt,
      'action',
      `Ciclo iniciado (${decision.steps.length} etapa${decision.steps.length > 1 ? 's' : ''}, orçamento previsto: ${decision.totalPlannedGold.toLocaleString('pt-BR')} Coins).`
    );

    view.webContents.send('game:execute-recovery-plan', decision.steps);
    this.broadcastState();
  }

  private maybeRunManualBuy(accountId: string): void {
    const rt = this.runtimeMap.get(accountId);
    const view = this.views.get(accountId);
    if (!rt || !view) return;

    if (rt.automationRuntime.phase !== 'idle') {
      pushLog(rt, 'warn', 'Já existe uma automação em execução nesta conta.');
      this.broadcastState();
      return;
    }

    const plan = buildBuyOnlyPlan({
      currentGold: rt.telemetry.currentGold,
      inventory: rt.telemetry.inventory,
      config: rt.config.automation
    });

    for (const note of plan.skippedReasons) {
      pushLog(rt, 'info', note);
    }

    if (plan.steps.length === 0) {
      this.broadcastState();
      return;
    }

    rt.automationRuntime.phase = 'buying';
    pushLog(
      rt,
      'action',
      `Compra manual iniciada (${plan.steps.length} item${plan.steps.length > 1 ? 's' : ''}, orçamento previsto: ${plan.totalPlannedGold.toLocaleString('pt-BR')} Coins).`
    );

    view.webContents.send('game:execute-recovery-plan', plan.steps);
    this.broadcastState();
  }

  private tickScriptRoutes(): void {
    for (const [accountId, rt] of this.runtimeMap.entries()) {
      if (rt.automationRuntime.routeRuntime.running) {
        this.runRouteTickForAccount(accountId, false);
      }
    }
  }

  private runRouteTickForAccount(accountId: string, forceAdvance: boolean): void {
    const rt = this.runtimeMap.get(accountId);
    const view = this.views.get(accountId);
    if (!rt || !view) return;

    const prevPaused = rt.automationRuntime.routeRuntime.pausedReason;
    const cfg = this.store.getConfig();
    const decision = evaluateRouteTick({
      account: rt,
      novatoMedianLevel: cfg.settings.novatoMedianLevel,
      now: Date.now(),
      forceAdvanceStep: forceAdvance
    });

    rt.automationRuntime.routeRuntime = decision.nextRuntime;

    if (decision.action === 'pause_note') {
      if (decision.nextRuntime.pausedReason && decision.nextRuntime.pausedReason !== prevPaused) {
        pushLog(rt, 'info', `[Rota Script] ${decision.nextRuntime.pausedReason}`);
        this.broadcastState();
      }
      return;
    }

    if (decision.action !== 'switch_hunt' || !decision.targetHuntSlug) {
      if (prevPaused && !decision.nextRuntime.pausedReason) {
        this.broadcastState();
      }
      return;
    }

    const steps: RecoveryStep[] = [];
    if (decision.buyBeforeSwitch && rt.config.automation.autoBuyEnabled) {
      const buyPlan = buildBuyOnlyPlan({
        currentGold: rt.telemetry.currentGold,
        inventory: rt.telemetry.inventory,
        config: rt.config.automation
      });
      steps.push(...buyPlan.steps);
    }

    steps.push({
      type: 'RETURN_TO_HUNT',
      huntName: decision.targetHuntName || decision.targetHuntSlug,
      huntSlug: decision.targetHuntSlug
    });

    rt.automationRuntime.phase = 'returning';
    if (decision.logMessage) {
      pushLog(rt, 'action', decision.logMessage);
      this.options.logger?.info(`route:${accountId}`, decision.logMessage);
    }
    view.webContents.send('game:execute-recovery-plan', steps);
    this.broadcastState();
  }

  private jumpToHuntNow(accountId: string, huntSlug: string, huntName: string): void {
    const rt = this.runtimeMap.get(accountId);
    const view = this.views.get(accountId);
    if (!rt || !view) return;
    if (rt.automationRuntime.phase !== 'idle') {
      pushLog(rt, 'warn', 'Aguarde a ação atual terminar antes de trocar de hunt.');
      this.broadcastState();
      return;
    }

    const slug = huntSlug.trim();
    const name = (huntName || slug).trim();
    if (!slug) return;

    rt.automationRuntime.phase = 'returning';
    const msg = `[Script WS] Trocando hunt para ${name} (${slug})...`;
    pushLog(rt, 'action', msg);
    this.options.logger?.info(`route:${accountId}`, msg);
    view.webContents.send('game:execute-recovery-plan', [
      { type: 'RETURN_TO_HUNT', huntName: name, huntSlug: slug }
    ] satisfies RecoveryStep[]);
    this.broadcastState();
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
      rt.telemetry = {
        ...rt.telemetry,
        ...partial,
        inventory: partial.inventory
          ? { ...rt.telemetry.inventory, ...partial.inventory }
          : rt.telemetry.inventory,
        liveBonuses: partial.liveBonuses
          ? {
              twitch:
                partial.liveBonuses.twitch !== undefined
                  ? partial.liveBonuses.twitch
                  : rt.telemetry.liveBonuses.twitch,
              kick:
                partial.liveBonuses.kick !== undefined
                  ? partial.liveBonuses.kick
                  : rt.telemetry.liveBonuses.kick
            }
          : rt.telemetry.liveBonuses,
        updatedAt: Date.now()
      };

      if (partial.liveBonuses) {
        this.checkLiveBonusAlerts();
      }

      if (!partial.inPokemonCenter) {
        if (partial.huntSlug && typeof partial.huntSlug === 'string' && partial.huntSlug.trim()) {
          rt.automationRuntime.lastKnownHuntSlug = partial.huntSlug.trim();
        }
        if (partial.huntName && !isInvalidHuntLabel(partial.huntName)) {
          rt.automationRuntime.lastKnownHunt = partial.huntName.trim();
        }
      }

      if (partial.trainerLevel && partial.trainerLevel !== rt.config.manualLevel) {
        try {
          rt.config = this.store.updateAccount(accountId, {
            manualLevel: partial.trainerLevel
          });
        } catch {
          // ignore
        }
      }

      if (
        partial.activePokemon?.types &&
        partial.activePokemon.types.length > 0 &&
        partial.activePokemon.types.join('/') !== rt.config.activePokemonTypes.join('/')
      ) {
        try {
          rt.config = this.store.updateAccount(accountId, {
            activePokemonTypes: partial.activePokemon.types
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
              : rt.config.automation.autoRecoverEnabled
                ? 'Time caiu no Centro Pokémon — iniciando recuperação automática.'
                : 'Seu time caiu e voltou ao Centro Pokémon.'
        }).show();
      }

      if (rt.status === 'center' && rt.config.automation.autoRecoverEnabled) {
        this.maybeRunRecovery(accountId, false);
      }

      this.broadcastState();
    });

    ipcMain.on('game:ws-status', (event, payload: { connected?: boolean }) => {
      const accountId = this.findAccountIdByWebContentsId(event.sender.id);
      if (!accountId) return;
      const rt = this.runtimeMap.get(accountId);
      if (!rt) return;
      rt.automationRuntime.wsConnected = Boolean(payload?.connected);
      this.broadcastState();
    });

    ipcMain.on('game:hunts-catalog', (event, payload: { hunts?: HuntCatalogEntry[] }) => {
      const accountId = this.findAccountIdByWebContentsId(event.sender.id);
      if (!accountId || !Array.isArray(payload?.hunts)) return;
      const rt = this.runtimeMap.get(accountId);
      if (!rt) return;
      rt.automationRuntime.availableHunts = payload.hunts
        .filter((h) => h && typeof h.slug === 'string' && typeof h.nome === 'string')
        .slice(0, 600);
      this.broadcastState();
    });

    ipcMain.on(
      'game:automation-log',
      (event, payload: { level: AutomationLogEntry['level']; message: string }) => {
        const accountId = this.findAccountIdByWebContentsId(event.sender.id);
        if (!accountId || !payload?.message) return;
        const rt = this.runtimeMap.get(accountId);
        if (!rt) return;
        pushLog(rt, payload.level, payload.message);
        const logFn =
          payload.level === 'error'
            ? this.options.logger?.error
            : payload.level === 'warn'
              ? this.options.logger?.warn
              : this.options.logger?.info;
        logFn?.(`auto:${accountId}`, payload.message);
        this.broadcastState();
      }
    );

    ipcMain.on(
      'game:automation-done',
      (event, payload: { ok: boolean; spentGold: number }) => {
        const accountId = this.findAccountIdByWebContentsId(event.sender.id);
        if (!accountId) return;
        const rt = this.runtimeMap.get(accountId);
        if (!rt) return;
        rt.automationRuntime.phase = 'idle';
        if (payload?.ok) {
          rt.automationRuntime.recoveriesCount += 1;
          rt.automationRuntime.goldSpentSession += Math.max(0, payload.spentGold || 0);
          pushLog(rt, 'info', 'Ciclo de recuperação concluído.');
        }
        this.broadcastState();
      }
    );

    ipcMain.on('game:dom-snapshot-reply', (event, data) => {
      const resolver = this.pendingDiagResolvers.get(event.sender.id);
      if (resolver) {
        this.pendingDiagResolvers.delete(event.sender.id);
        resolver(data);
      }
    });

    const assertShellSender = (event: Electron.IpcMainInvokeEvent): void => {
      if (!this.mainWindow || event.sender.id !== this.mainWindow.webContents.id) {
        throw new Error('Unauthorized IPC sender');
      }
    };

    ipcMain.handle('shell:get-state', (e) => {
      assertShellSender(e);
      return this.getAppState();
    });

    ipcMain.handle('shell:set-layout', (e, patch: Partial<ShellLayout>) => {
      assertShellSender(e);
      const nextLayout = { ...this.layout, ...patch };
      if (patch.activeTab && !WORKSPACE_SECTIONS.has(patch.activeTab)) {
        nextLayout.selectedAccountId = patch.activeTab;
      }
      this.layout = nextLayout;
      this.updateViewBounds();
      this.broadcastState();
      return this.layout;
    });

    ipcMain.handle('shell:set-modal-overlay', (e, open: boolean) => {
      assertShellSender(e);
      this.modalOverlayOpen = Boolean(open);
      this.updateViewBounds();
    });

    ipcMain.handle('shell:add-account', (e, name?: string) => {
      assertShellSender(e);
      const acc = this.store.addAccount(name);
      this.runtimeMap.set(acc.id, {
        config: acc,
        telemetry: emptyTelemetry(),
        automationRuntime: createInitialAutomationRuntime(),
        lastPokemon: null,
        pokemonHistory: [],
        status: 'idle',
        isLoaded: false,
        memoryMb: null
      });
      this.ensureAccountView(acc);
      this.layout.activeTab = acc.id;
      this.layout.selectedAccountId = acc.id;
      this.updateViewBounds();
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle('shell:rename-account', (e, id: string, name: string) => {
      assertShellSender(e);
      const updated = this.store.updateAccount(id, { name });
      const rt = this.runtimeMap.get(id);
      if (rt) rt.config = updated;
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle('shell:remove-account', (e, id: string) => {
      assertShellSender(e);
      const nextCfg = this.store.removeAccount(id);
      const view = this.views.get(id);
      if (view) {
        if (this.mainWindow && !this.mainWindow.isDestroyed()) {
          this.mainWindow.contentView.removeChildView(view);
        }
        view.webContents.close();
        this.views.delete(id);
      }
      const liveWin = this.liveWindows.get(id);
      if (liveWin && !liveWin.isDestroyed()) {
        liveWin.destroy();
      }
      this.liveWindows.delete(id);
      this.runtimeMap.delete(id);
      if (this.layout.activeTab === id) {
        this.layout.activeTab = nextCfg.accounts[0]?.id ?? 'dashboard';
      }
      if (this.layout.selectedAccountId === id) {
        this.layout.selectedAccountId = nextCfg.accounts[0]?.id ?? 'acc-1';
      }
      this.updateViewBounds();
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle('shell:reload-account', (e, id: string) => {
      assertShellSender(e);
      const view = this.views.get(id);
      if (view) view.webContents.reload();
    });

    ipcMain.handle('shell:update-account', (e, id: string, patch: Partial<AccountConfig>) => {
      assertShellSender(e);
      const updated = this.store.updateAccount(id, patch);
      const rt = this.runtimeMap.get(id);
      if (rt) rt.config = updated;
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle(
      'shell:update-automation',
      (e, accountId: string, patch: Partial<AccountAutomationConfig>) => {
        assertShellSender(e);
        const rt = this.runtimeMap.get(accountId);
        if (!rt) return this.getAppState();
        const nextAuto: AccountAutomationConfig = {
          ...rt.config.automation,
          ...patch
        };
        const updated = this.store.updateAccount(accountId, { automation: nextAuto });
        rt.config = updated;
        this.broadcastState();
        return this.getAppState();
      }
    );

    ipcMain.handle('shell:trigger-manual-recovery', (e, accountId: string) => {
      assertShellSender(e);
      this.maybeRunRecovery(accountId, true);
      return this.getAppState();
    });

    ipcMain.handle('shell:trigger-manual-buy', (e, accountId: string) => {
      assertShellSender(e);
      this.maybeRunManualBuy(accountId);
      return this.getAppState();
    });

    ipcMain.handle('shell:reset-death-loop', (e, accountId: string) => {
      assertShellSender(e);
      const rt = this.runtimeMap.get(accountId);
      if (rt) {
        rt.automationRuntime.phase = 'idle';
        rt.automationRuntime.recentDeathTimestamps = [];
        pushLog(rt, 'info', 'Trava anti-loop rearmada manualmente.');
        this.broadcastState();
      }
      return this.getAppState();
    });

    ipcMain.handle(
      'shell:start-script-route',
      (
        e,
        accountId: string,
        routeId: ScriptRouteId,
        options?: { autoScaleEnabled?: boolean; targetStoneType?: PokemonType | null }
      ) => {
        assertShellSender(e);
        const rt = this.runtimeMap.get(accountId);
        if (!rt) return this.getAppState();
        const cfg = this.store.getConfig();
        const targetStoneType = options?.targetStoneType ?? null;
        const plan = generateRouteById(routeId, {
          account: rt,
          novatoMedianLevel: cfg.settings.novatoMedianLevel,
          targetStoneType
        });
        if (!plan) return this.getAppState();
        if (!plan.unlocked) {
          pushLog(rt, 'warn', plan.lockReason ?? 'Rota ainda bloqueada para o nível atual.');
          this.broadcastState();
          return this.getAppState();
        }

        rt.automationRuntime.routeRuntime = createStartedRouteRuntime({
          plan,
          autoScaleEnabled: options?.autoScaleEnabled !== false,
          targetStoneType,
          now: Date.now()
        });
        pushLog(rt, 'action', `Rota Script ativada: ${plan.name}.`);
        this.broadcastState();
        this.runRouteTickForAccount(accountId, false);
        return this.getAppState();
      }
    );

    ipcMain.handle('shell:stop-script-route', (e, accountId: string) => {
      assertShellSender(e);
      const rt = this.runtimeMap.get(accountId);
      if (rt) {
        const prevName = rt.automationRuntime.routeRuntime.activeRouteName;
        rt.automationRuntime.routeRuntime = createInitialRouteRuntime();
        if (prevName) {
          pushLog(rt, 'info', `Rota Script parada: ${prevName}.`);
        }
        this.broadcastState();
      }
      return this.getAppState();
    });

    ipcMain.handle('shell:advance-script-route', (e, accountId: string) => {
      assertShellSender(e);
      this.runRouteTickForAccount(accountId, true);
      return this.getAppState();
    });

    ipcMain.handle(
      'shell:select-hunt-now',
      (e, accountId: string, huntSlug: string, huntName: string) => {
        assertShellSender(e);
        this.jumpToHuntNow(accountId, String(huntSlug || ''), String(huntName || ''));
        return this.getAppState();
      }
    );

    ipcMain.handle(
      'shell:apply-route-preset',
      (e, accountId: string, routeId: ScriptRouteId, targetStoneType?: PokemonType | null) => {
        assertShellSender(e);
        const rt = this.runtimeMap.get(accountId);
        if (!rt) return this.getAppState();
        const cfg = this.store.getConfig();
        const plan = generateRouteById(routeId, {
          account: rt,
          novatoMedianLevel: cfg.settings.novatoMedianLevel,
          targetStoneType: targetStoneType ?? null
        });
        if (!plan) return this.getAppState();

        const recMap = new Map(plan.recommendedItems.map((i) => [i.itemId, i]));
        const nextItems = rt.config.automation.items.map((rule) => {
          const rec = recMap.get(rule.itemId);
          if (rec) {
            return {
              ...rule,
              enabled: true,
              minStock: rec.minStock,
              targetStock: rec.targetStock
            };
          }
          return { ...rule, enabled: false };
        });

        const updated = this.store.updateAccount(accountId, {
          automation: {
            ...rt.config.automation,
            autoRecoverEnabled: true,
            autoBuyEnabled: true,
            items: nextItems
          }
        });
        rt.config = updated;
        pushLog(
          rt,
          'action',
          `Kit de suprimentos aplicado para "${plan.name}" (limites de Gold preservados).`
        );
        this.broadcastState();
        return this.getAppState();
      }
    );

    ipcMain.handle(
      'shell:inspect-manual-pokemon',
      (e, accountId: string, sheet: ParsedPokemonSheet) => {
        assertShellSender(e);
        const rt = this.runtimeMap.get(accountId);
        if (rt) {
          rt.lastPokemon = sheet;
          rt.pokemonHistory = [sheet, ...rt.pokemonHistory].slice(0, 6);
        }
        this.broadcastState();
        return this.getAppState();
      }
    );

    ipcMain.handle('shell:update-settings', (e, patch: Partial<AppSettings>) => {
      assertShellSender(e);
      const prev = this.store.getConfig().settings;
      const next = this.store.updateSettings(patch);
      if (next.theme !== prev.theme) {
        this.applyWindowTheme(next.theme);
      }
      if (next.liveViewer.muted !== prev.liveViewer.muted) {
        for (const win of this.liveWindows.values()) {
          if (!win.isDestroyed()) win.webContents.setAudioMuted(next.liveViewer.muted);
        }
      }
      if (next.pokeidleUrl !== prev.pokeidleUrl && isAllowedNavigationUrl(next.pokeidleUrl)) {
        for (const view of this.views.values()) {
          void view.webContents.loadURL(next.pokeidleUrl);
        }
      }
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle('shell:copy-text', async (e, text: string) => {
      assertShellSender(e);
      const { clipboard } = await import('electron');
      clipboard.writeText(String(text ?? ''));
      return true;
    });

    ipcMain.handle('shell:request-diagnostics', async (e, accountId: string) => {
      assertShellSender(e);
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

    ipcMain.handle('shell:quit-app', (e) => {
      assertShellSender(e);
      onQuitRequested();
    });

    ipcMain.handle('shell:check-update', async (e) => {
      assertShellSender(e);
      if (this.updater) {
        await this.updater.checkForUpdates({ manual: true });
      }
      return this.getAppState();
    });

    ipcMain.handle('shell:apply-update', (e) => {
      assertShellSender(e);
      if (!this.updater) return { ok: false, error: 'Atualizador não inicializado.' };
      return this.updater.applyUpdateNow();
    });

    ipcMain.handle('shell:defer-update', (e) => {
      assertShellSender(e);
      this.updater?.deferAutoInstall();
      return this.getAppState();
    });

    ipcMain.handle(
      'shell:open-live-channel',
      (e, accountId: string, url: string, external = false) => {
        assertShellSender(e);
        return this.openLiveChannelWindow(accountId, url, Boolean(external));
      }
    );

    ipcMain.handle('shell:set-ai-api-key', (e, plainKey: string) => {
      assertShellSender(e);
      const trimmed = typeof plainKey === 'string' ? plainKey.trim() : '';
      if (!trimmed) {
        this.store.setAiSecretEncrypted(null);
      } else if (safeStorage.isEncryptionAvailable()) {
        const enc = safeStorage.encryptString(trimmed).toString('base64');
        this.store.setAiSecretEncrypted(`dpapi:${enc}`);
      } else {
        // Fallback encoding only if OS keyring unavailable
        this.store.setAiSecretEncrypted(`b64:${Buffer.from(trimmed, 'utf8').toString('base64')}`);
      }
      this.broadcastState();
      return this.getAppState();
    });

    ipcMain.handle('shell:get-logs', (e, maxLines = 120) => {
      assertShellSender(e);
      if (!this.options.logger) {
        return { path: '', content: 'Logger indisponível.' };
      }
      return {
        path: this.options.logger.getLogPath(),
        content: this.options.logger.readRecent(
          typeof maxLines === 'number' && Number.isFinite(maxLines) ? Math.min(500, Math.max(20, maxLines)) : 120
        )
      };
    });

    ipcMain.handle('shell:open-logs-folder', (e) => {
      assertShellSender(e);
      const logPath = this.options.logger?.getLogPath();
      if (!logPath) return false;
      shell.showItemInFolder(logPath);
      return true;
    });

    ipcMain.handle(
      'shell:ask-coach',
      async (
        e,
        payload: { accountId: string; question: string; history: CoachChatMessage[] }
      ) => {
        assertShellSender(e);
        const cfg = this.store.getConfig();
        const rt =
          this.runtimeMap.get(payload?.accountId) ??
          this.runtimeMap.values().next().value;
        if (!rt) {
          return {
            content: 'Nenhuma conta ativa encontrada.',
            sources: [],
            engineLabel: 'Wiki Local'
          };
        }

        const apiKey = this.decryptStoredAiKey();
        return await askCoachAgent({
          question: String(payload?.question ?? ''),
          history: Array.isArray(payload?.history) ? payload.history : [],
          account: rt,
          novatoMedianLevel: cfg.settings.novatoMedianLevel,
          aiConfig: cfg.settings.ai,
          apiKey
        });
      }
    );
  }

  private decryptStoredAiKey(): string | null {
    const raw = this.store.getAiSecretEncrypted();
    if (!raw) return null;
    try {
      if (raw.startsWith('dpapi:')) {
        if (!safeStorage.isEncryptionAvailable()) return null;
        return safeStorage.decryptString(Buffer.from(raw.slice(6), 'base64'));
      }
      if (raw.startsWith('b64:')) {
        return Buffer.from(raw.slice(4), 'base64').toString('utf8');
      }
      return null;
    } catch {
      return null;
    }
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
