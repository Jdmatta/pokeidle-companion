import { Notification } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AppLogger } from '../core/logger';
import { UpdateState } from '../core/types';
import {
  clearUpdateAttemptRecord,
  IN_PLACE_SWAP_VBS,
  recordUpdateAttempt,
  resolvePortableExecutablePath,
  shouldBlockUpdateLoop,
  verifyDownloadedExe
} from '../core/updater/verify';
import {
  GitHubReleasePayload,
  isAllowedGitHubDownloadUrl,
  isNewerVersion,
  parseSha256File,
  pickReleaseAssets
} from '../core/updater/version';

export { IN_PLACE_SWAP_VBS, resolvePortableExecutablePath, verifyDownloadedExe };

export const GITHUB_REPO = 'Jdmatta/pokeidle-companion';
const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
const CHECK_INTERVAL_MS = 30 * 60 * 1000;
const AUTO_INSTALL_COUNTDOWN_SEC = 15;

export interface AutoUpdaterDeps {
  currentVersion: string;
  userDataPath: string;
  logger: AppLogger;
  getSettings: () => {
    autoUpdateEnabled: boolean;
    autoRestartOnUpdate: boolean;
    alertNotifications: boolean;
  };
  onStateChange: (state: UpdateState) => void;
  onQuitForUpdate: () => void;
}

export function createPortableAutoUpdater(deps: AutoUpdaterDeps) {
  const portableExePath = resolvePortableExecutablePath();
  const attemptStateFile = path.join(deps.userDataPath, 'updates', 'attempt-state.json');

  let state: UpdateState = {
    status: 'idle',
    currentVersion: deps.currentVersion,
    latestVersion: null,
    downloadProgress: 0,
    releaseUrl: null,
    canSelfReplace: Boolean(portableExePath),
    stagedExePath: null,
    autoInstallCountdownSec: null,
    errorMessage: null,
    lastCheckedAt: null
  };

  let intervalTimer: ReturnType<typeof setInterval> | null = null;
  let startupTimer: ReturnType<typeof setTimeout> | null = null;
  let countdownTimer: ReturnType<typeof setInterval> | null = null;
  let checkInFlight = false;

  const setState = (patch: Partial<UpdateState>) => {
    state = { ...state, ...patch };
    deps.onStateChange({ ...state });
  };

  const clearCountdown = () => {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    if (state.autoInstallCountdownSec !== null) {
      setState({ autoInstallCountdownSec: null });
    }
  };

  const cleanupOldArtifacts = () => {
    try {
      if (portableExePath) {
        const oldBak = `${portableExePath}.old`;
        if (fs.existsSync(oldBak)) {
          fs.unlinkSync(oldBak);
          deps.logger.info('updater', 'Removed leftover .old backup', { oldBak });
        }
      }
    } catch (err) {
      deps.logger.warn('updater', 'Could not remove leftover .old backup', {
        err: err instanceof Error ? err.message : String(err)
      });
    }
  };

  const startAutoInstallCountdown = () => {
    clearCountdown();
    if (!state.canSelfReplace || state.status !== 'ready' || !state.latestVersion) return;

    const loopGuard = shouldBlockUpdateLoop(attemptStateFile, state.latestVersion);
    if (loopGuard.blocked) {
      const msg = `Auto-reinício pausado após ${loopGuard.attempts} tentativas sem troca para v${state.latestVersion}. Veja o log em Configurações.`;
      deps.logger.warn('updater', msg, { portableExePath });
      setState({ errorMessage: msg });
      return;
    }

    deps.logger.info('updater', `Starting ${AUTO_INSTALL_COUNTDOWN_SEC}s auto-install countdown`, {
      targetVersion: state.latestVersion
    });
    let remaining = AUTO_INSTALL_COUNTDOWN_SEC;
    setState({ autoInstallCountdownSec: remaining });
    countdownTimer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearCountdown();
        applyUpdateNow();
      } else {
        setState({ autoInstallCountdownSec: remaining });
      }
    }, 1000);
  };

  async function downloadFileWithProgress(
    url: string,
    destPath: string,
    expectedSize?: number
  ): Promise<void> {
    if (!isAllowedGitHubDownloadUrl(url)) {
      throw new Error('URL de download fora dos domínios oficiais do GitHub.');
    }

    const res = await fetch(url, {
      headers: { 'User-Agent': `PokeIdle-Companion/${deps.currentVersion}` },
      redirect: 'follow'
    });

    if (!res.ok || !res.body) {
      throw new Error(`Falha ao baixar atualização (HTTP ${res.status}).`);
    }

    if (res.url && !isAllowedGitHubDownloadUrl(res.url)) {
      throw new Error('Redirecionamento bloqueado por segurança.');
    }

    const totalBytes = Number(res.headers.get('content-length')) || expectedSize || 0;
    const dir = path.dirname(destPath);
    fs.mkdirSync(dir, { recursive: true });

    const tmpDest = `${destPath}.part`;
    const fileStream = fs.createWriteStream(tmpDest);
    const reader = res.body.getReader();

    let downloaded = 0;
    let lastReportedPct = -1;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          fileStream.write(Buffer.from(value));
          downloaded += value.byteLength;
          if (totalBytes > 0) {
            const pct = Math.min(99, Math.floor((downloaded / totalBytes) * 100));
            if (pct !== lastReportedPct) {
              lastReportedPct = pct;
              setState({ downloadProgress: pct });
            }
          }
        }
      }

      await new Promise<void>((resolve, reject) => {
        fileStream.end(() => resolve());
        fileStream.on('error', reject);
      });

      if (fs.existsSync(destPath)) {
        fs.unlinkSync(destPath);
      }
      fs.renameSync(tmpDest, destPath);
    } catch (err) {
      try {
        fileStream.destroy();
      } catch {
        // ignore
      }
      try {
        if (fs.existsSync(tmpDest)) fs.unlinkSync(tmpDest);
      } catch {
        // ignore
      }
      throw err;
    }
  }

  async function checkForUpdates(options?: { manual?: boolean }): Promise<UpdateState> {
    if (checkInFlight || state.status === 'downloading' || state.status === 'installing') {
      return state;
    }

    const settings = deps.getSettings();
    if (!options?.manual && !settings.autoUpdateEnabled) {
      return state;
    }

    checkInFlight = true;
    deps.logger.info('updater', 'Checking GitHub Releases', {
      currentVersion: deps.currentVersion,
      manual: Boolean(options?.manual),
      canSelfReplace: state.canSelfReplace
    });

    setState({
      status: 'checking',
      errorMessage: null,
      lastCheckedAt: Date.now()
    });

    try {
      const res = await fetch(LATEST_RELEASE_API, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': `PokeIdle-Companion/${deps.currentVersion}`
        }
      });

      if (!res.ok) {
        throw new Error(`GitHub respondeu HTTP ${res.status}`);
      }

      const payload = (await res.json()) as GitHubReleasePayload;
      const release = pickReleaseAssets(payload);

      if (!release || !isNewerVersion(release.version, deps.currentVersion)) {
        clearUpdateAttemptRecord(attemptStateFile);
        deps.logger.info('updater', 'Already up to date', {
          currentVersion: deps.currentVersion,
          latestRemote: release?.version ?? null
        });
        setState({
          status: 'up-to-date',
          latestVersion: release?.version ?? deps.currentVersion,
          releaseUrl: release?.releaseUrl ?? null,
          downloadProgress: 0,
          errorMessage: null
        });
        return state;
      }

      const stagedPath = path.join(deps.userDataPath, 'updates', 'PokeIdle-Companion-staged.exe');
      let expectedSha256: string | null = null;
      if (release.sha256Asset) {
        const shaRes = await fetch(release.sha256Asset.browser_download_url, {
          headers: { 'User-Agent': `PokeIdle-Companion/${deps.currentVersion}` },
          redirect: 'follow'
        });
        if (shaRes.ok) {
          expectedSha256 = parseSha256File(await shaRes.text());
        }
      }

      // Reuse already-staged file if it passes SHA-256 verification (avoids re-downloading 79MB)
      let reusedValidStaged = false;
      if (fs.existsSync(stagedPath) && expectedSha256) {
        const checkExisting = await verifyDownloadedExe(stagedPath, expectedSha256);
        if (checkExisting.ok) {
          reusedValidStaged = true;
          deps.logger.info('updater', 'Reusing already-verified staged binary', {
            version: release.version
          });
        }
      }

      if (!reusedValidStaged) {
        deps.logger.info('updater', 'Downloading new version', {
          version: release.version,
          asset: release.exeAsset.name,
          size: release.exeAsset.size
        });
        setState({
          status: 'downloading',
          latestVersion: release.version,
          releaseUrl: release.releaseUrl,
          downloadProgress: 1,
          errorMessage: null
        });

        await downloadFileWithProgress(
          release.exeAsset.browser_download_url,
          stagedPath,
          release.exeAsset.size
        );

        const verification = await verifyDownloadedExe(stagedPath, expectedSha256);
        if (!verification.ok) {
          try {
            if (fs.existsSync(stagedPath)) fs.unlinkSync(stagedPath);
          } catch {
            // ignore
          }
          throw new Error(verification.reason || 'Falha ao validar executável baixado.');
        }
      }

      deps.logger.info('updater', 'Update verified and ready to apply', {
        version: release.version,
        sha256Verified: Boolean(expectedSha256)
      });

      setState({
        status: 'ready',
        latestVersion: release.version,
        releaseUrl: release.releaseUrl,
        downloadProgress: 100,
        stagedExePath: stagedPath,
        errorMessage: null
      });

      const loopGuard = shouldBlockUpdateLoop(attemptStateFile, release.version);
      if (loopGuard.blocked) {
        const msg = `Atualização automática pausada (v${release.version} já tentou ${loopGuard.attempts}x). Clique em "Atualizar agora" ou veja o log em Configurações.`;
        deps.logger.warn('updater', msg);
        setState({ errorMessage: msg });
        return state;
      }

      if (deps.getSettings().alertNotifications && Notification.isSupported()) {
        new Notification({
          title: `PokeIdle Companion v${release.version} pronta`,
          body: state.canSelfReplace
            ? deps.getSettings().autoRestartOnUpdate
              ? 'Atualizando o mesmo executável em 15 segundos (você pode adiar na barra superior).'
              : 'Clique em "Atualizar" na barra superior para aplicar no mesmo arquivo.'
            : 'Nova versão disponível (modo dev: rode pelo .exe portátil para auto-substituir).'
        }).show();
      }

      if (state.canSelfReplace && deps.getSettings().autoRestartOnUpdate) {
        startAutoInstallCountdown();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao verificar atualização.';
      deps.logger.error('updater', 'Update check/download failed', { error: msg });
      setState({
        status: 'error',
        errorMessage: msg,
        downloadProgress: 0
      });
    } finally {
      checkInFlight = false;
    }

    return state;
  }

  function applyUpdateNow(): { ok: boolean; error?: string } {
    clearCountdown();
    if (!portableExePath) {
      const err = 'Auto-substituição só funciona executando pelo PokeIdle-Companion.exe portátil.';
      deps.logger.warn('updater', err);
      return { ok: false, error: err };
    }
    if (!state.stagedExePath || !fs.existsSync(state.stagedExePath)) {
      const err = 'Nenhuma atualização baixada pronta para instalar.';
      deps.logger.warn('updater', err);
      return { ok: false, error: err };
    }

    if (state.latestVersion) {
      recordUpdateAttempt(attemptStateFile, state.latestVersion);
    }

    setState({ status: 'installing', errorMessage: null });

    try {
      const scriptPath = path.join(os.tmpdir(), `pokeidle-update-${process.pid}.vbs`);
      fs.writeFileSync(scriptPath, IN_PLACE_SWAP_VBS, 'utf8');

      const wscriptExe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wscript.exe');
      deps.logger.info('updater', 'Spawning silent wscript.exe swapper and quitting app', {
        target: portableExePath,
        staged: state.stagedExePath,
        scriptPath,
        pid: process.pid
      });

      const child = spawn(wscriptExe, ['//B', '//Nologo', scriptPath], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        cwd: os.tmpdir(),
        env: {
          ...process.env,
          POKEIDLE_TARGET_EXE: portableExePath,
          POKEIDLE_STAGED_EXE: state.stagedExePath,
          POKEIDLE_OLD_PID: String(process.pid),
          POKEIDLE_UPDATE_LOG: deps.logger.getLogPath()
        }
      });
      child.unref();

      deps.onQuitForUpdate();
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao iniciar atualização.';
      deps.logger.error('updater', 'Failed to spawn wscript.exe swapper', { error: msg });
      setState({ status: 'error', errorMessage: msg });
      return { ok: false, error: msg };
    }
  }

  function deferAutoInstall(): void {
    deps.logger.info('updater', 'User deferred automatic restart');
    clearCountdown();
  }

  function startSchedule(): void {
    cleanupOldArtifacts();
    if (startupTimer) clearTimeout(startupTimer);
    if (intervalTimer) clearInterval(intervalTimer);

    startupTimer = setTimeout(() => {
      void checkForUpdates({ manual: false });
    }, 6000);

    intervalTimer = setInterval(() => {
      void checkForUpdates({ manual: false });
    }, CHECK_INTERVAL_MS);
  }

  function stopSchedule(): void {
    clearCountdown();
    if (startupTimer) {
      clearTimeout(startupTimer);
      startupTimer = null;
    }
    if (intervalTimer) {
      clearInterval(intervalTimer);
      intervalTimer = null;
    }
  }

  return {
    getState: () => ({ ...state }),
    checkForUpdates,
    applyUpdateNow,
    deferAutoInstall,
    startSchedule,
    stopSchedule
  };
}

export type PortableAutoUpdater = ReturnType<typeof createPortableAutoUpdater>;
