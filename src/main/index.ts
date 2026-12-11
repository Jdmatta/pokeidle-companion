import { Tray, app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { createFileLogger } from '../core/logger';
import { createPortableAutoUpdater, PortableAutoUpdater } from './auto-updater';
import { createStore } from './store';
import { createAppTray } from './tray';
import { WindowManager } from './window-manager';

const isSmokeTest = process.argv.includes('--smoke-test');

app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

const gotLock = isSmokeTest ? true : app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let tray: Tray | null = null;
let manager: WindowManager | null = null;
let updater: PortableAutoUpdater | null = null;

if (gotLock) {
  app.on('second-instance', () => {
    manager?.showMainWindow();
  });

  app.on('window-all-closed', () => {
    if (isSmokeTest) {
      app.quit();
    }
    // Keep alive in system tray when not quitting
  });

  void app.whenReady().then(() => {
    const appRoot = app.isPackaged ? app.getAppPath() : process.cwd();
    const userDataPath = isSmokeTest
      ? path.join(app.getPath('temp'), 'pokeidle-companion-smoke')
      : app.getPath('userData');
    const configPath = path.join(userDataPath, 'config.json');
    const logPath = path.join(userDataPath, 'logs', 'app.log');
    const logger = createFileLogger(logPath);

    logger.info('app', 'Starting PokeIdle Companion', {
      version: app.getVersion(),
      isPackaged: app.isPackaged,
      portableExe: process.env.PORTABLE_EXECUTABLE_FILE ?? null,
      platform: process.platform,
      electron: process.versions.electron
    });

    process.on('uncaughtException', (err) => {
      logger.error('process', 'Uncaught exception', {
        message: err.message,
        stack: err.stack?.slice(0, 600)
      });
    });
    process.on('unhandledRejection', (reason) => {
      logger.error('process', 'Unhandled rejection', {
        reason: reason instanceof Error ? reason.message : String(reason)
      });
    });

    const store = createStore(configPath);
    store.load();

    const shellPreloadPath = path.join(appRoot, 'dist', 'preload', 'shell-preload.cjs');
    const gameObserverPreloadPath = path.join(
      appRoot,
      'dist',
      'preload',
      'game-observer-preload.cjs'
    );
    const rendererHtmlPath = path.join(appRoot, 'dist', 'renderer', 'index.html');
    const iconPath = path.join(appRoot, 'assets', 'icon.png');

    if (isSmokeTest) {
      if (!fs.existsSync(shellPreloadPath)) {
        throw new Error(`Missing shell preload: ${shellPreloadPath}`);
      }
      if (!fs.existsSync(gameObserverPreloadPath)) {
        throw new Error(`Missing game preload: ${gameObserverPreloadPath}`);
      }
      if (!fs.existsSync(rendererHtmlPath)) {
        throw new Error(`Missing renderer build: ${rendererHtmlPath}`);
      }
    }

    const isDev = process.argv.includes('--dev');
    const devServerUrl = !app.isPackaged && !isSmokeTest && isDev ? 'http://localhost:5173' : undefined;

    manager = new WindowManager(store, {
      shellPreloadPath,
      gameObserverPreloadPath,
      rendererHtmlPath,
      devServerUrl,
      iconPath,
      logger
    });

    const quitGracefully = (forUpdate = false) => {
      logger.info('app', forUpdate ? 'Quitting to apply update' : 'Quitting gracefully');
      updater?.stopSchedule();
      manager?.setQuitting(true);
      tray?.destroy();
      tray = null;
      app.quit();
      if (forUpdate) {
        setTimeout(() => {
          app.exit(0);
        }, 2500).unref();
      }
    };

    updater = createPortableAutoUpdater({
      currentVersion: app.getVersion(),
      userDataPath,
      logger,
      getSettings: () => {
        const s = store.getConfig().settings;
        return {
          autoUpdateEnabled: s.autoUpdateEnabled,
          autoRestartOnUpdate: s.autoRestartOnUpdate,
          alertNotifications: s.alertNotifications
        };
      },
      onStateChange: (nextState) => {
        manager?.setUpdateState(nextState);
      },
      onQuitForUpdate: () => quitGracefully(true)
    });
    manager.attachUpdater(updater);

    manager.registerIpcHandlers(() => quitGracefully(false));

    const win = manager.createMainWindow(isSmokeTest);

    if (isSmokeTest) {
      win.once('ready-to-show', () => {
        quitGracefully(false);
      });
      setTimeout(() => {
        quitGracefully(false);
      }, 1500);
      return;
    }

    updater.startSchedule();

    tray = createAppTray(iconPath, {
      onShowWindow: () => manager?.showMainWindow(),
      onReloadActive: () => manager?.reloadActiveAccount(),
      onQuit: () => quitGracefully(false)
    });
  });
}
