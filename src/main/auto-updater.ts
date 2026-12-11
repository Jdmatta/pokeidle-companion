import { Notification } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { UpdateState } from '../core/types';
import {
  IN_PLACE_SWAP_PS1,
  resolvePortableExecutablePath,
  verifyDownloadedExe
} from '../core/updater/verify';
import {
  GitHubReleasePayload,
  isAllowedGitHubDownloadUrl,
  isNewerVersion,
  parseSha256File,
  pickReleaseAssets
} from '../core/updater/version';

export { IN_PLACE_SWAP_PS1, resolvePortableExecutablePath, verifyDownloadedExe };

export const GITHUB_REPO = 'Jdmatta/pokeidle-companion';
const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
const CHECK_INTERVAL_MS = 30 * 60 * 1000;
const AUTO_INSTALL_COUNTDOWN_SEC = 15;

export interface AutoUpdaterDeps {
  currentVersion: string;
  userDataPath: string;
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
        }
      }
    } catch {
      // ignore locked backup
    }
  };

  const startAutoInstallCountdown = () => {
    clearCountdown();
    if (!state.canSelfReplace || state.status !== 'ready') return;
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
        setState({
          status: 'up-to-date',
          latestVersion: release?.version ?? deps.currentVersion,
          releaseUrl: release?.releaseUrl ?? null,
          downloadProgress: 0,
          errorMessage: null
        });
        return state;
      }

      // Already staged this exact version?
      const stagedPath = path.join(deps.userDataPath, 'updates', 'PokeIdle-Companion-staged.exe');
      if (state.stagedExePath === stagedPath && state.latestVersion === release.version && fs.existsSync(stagedPath)) {
        setState({ status: 'ready', downloadProgress: 100 });
        return state;
      }

      setState({
        status: 'downloading',
        latestVersion: release.version,
        releaseUrl: release.releaseUrl,
        downloadProgress: 1,
        errorMessage: null
      });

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

      setState({
        status: 'ready',
        latestVersion: release.version,
        releaseUrl: release.releaseUrl,
        downloadProgress: 100,
        stagedExePath: stagedPath,
        errorMessage: null
      });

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
      return {
        ok: false,
        error: 'Auto-substituição só funciona executando pelo PokeIdle-Companion.exe portátil.'
      };
    }
    if (!state.stagedExePath || !fs.existsSync(state.stagedExePath)) {
      return { ok: false, error: 'Nenhuma atualização baixada pronta para instalar.' };
    }

    setState({ status: 'installing', errorMessage: null });

    try {
      const scriptPath = path.join(os.tmpdir(), `pokeidle-update-${process.pid}.ps1`);
      fs.writeFileSync(scriptPath, IN_PLACE_SWAP_PS1, 'utf8');

      const child = spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-WindowStyle',
          'Hidden',
          '-File',
          scriptPath
        ],
        {
          detached: true,
          stdio: 'ignore',
          windowsHide: true,
          env: {
            ...process.env,
            POKEIDLE_TARGET_EXE: portableExePath,
            POKEIDLE_STAGED_EXE: state.stagedExePath,
            POKEIDLE_OLD_PID: String(process.pid)
          }
        }
      );
      child.unref();

      deps.onQuitForUpdate();
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao iniciar atualização.';
      setState({ status: 'error', errorMessage: msg });
      return { ok: false, error: msg };
    }
  }

  function deferAutoInstall(): void {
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
