import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Static, injection-free Windows batch swapper executed via `cmd.exe /d /c`.
 *
 * Why cmd.exe instead of PowerShell:
 * On Windows, Node's `spawn('powershell.exe', ..., { detached: true, stdio: 'ignore' })`
 * exits immediately with code 0 without executing the script when detached from a console.
 * `cmd.exe /d /c` runs reliably while detached and hidden (`windowsHide: true`), survives
 * Electron + NSIS exiting, handles cross-drive copies (`copy /y /b`), preserves `!` in
 * paths (no delayed expansion), writes timestamped logs, rolls back on failure, relaunches
 * the updated PokeIdle-Companion.exe, and deletes itself.
 */
export const IN_PLACE_SWAP_CMD = [
  '@echo off',
  'setlocal disabledelayedexpansion',
  'set "TARGET=%POKEIDLE_TARGET_EXE%"',
  'set "STAGED=%POKEIDLE_STAGED_EXE%"',
  'set "OLD_PID=%POKEIDLE_OLD_PID%"',
  'set "LOG=%POKEIDLE_UPDATE_LOG%"',
  'set "BACKUP=%TARGET%.old"',
  '',
  'if not "%LOG%"=="" echo [%date% %time%] [INFO] [updater-cmd] Starting in-place swap for "%TARGET%" >> "%LOG%"',
  'if "%TARGET%"=="" goto :fail_args',
  'if "%STAGED%"=="" goto :fail_args',
  'if not exist "%STAGED%" goto :fail_missing',
  '',
  'rem 1. Wait up to 20s for Electron process PID to exit',
  'set /a PID_WAIT=0',
  ':wait_pid',
  'if "%OLD_PID%"=="" goto :after_pid',
  'if "%OLD_PID%"=="0" goto :after_pid',
  'tasklist /FI "PID eq %OLD_PID%" /NH 2>nul | find "%OLD_PID%" >nul',
  'if errorlevel 1 goto :after_pid',
  'set /a PID_WAIT+=1',
  'if %PID_WAIT% GEQ 20 goto :after_pid',
  'ping -n 2 127.0.0.1 >nul',
  'goto :wait_pid',
  '',
  ':after_pid',
  'rem Give NSIS portable stub 2s to finish cleanup and release file lock',
  'ping -n 3 127.0.0.1 >nul',
  '',
  'rem 2. Retry atomic backup + binary copy up to 45 times (1s each)',
  'set /a TRY=0',
  ':retry_swap',
  'set /a TRY+=1',
  'if exist "%BACKUP%" del /f /q "%BACKUP%" >nul 2>&1',
  'if exist "%TARGET%" move /y "%TARGET%" "%BACKUP%" >nul 2>&1',
  'if not exist "%TARGET%" (',
  '  copy /y /b "%STAGED%" "%TARGET%" >nul 2>&1',
  '  if not errorlevel 1 goto :swap_ok',
  '  if exist "%BACKUP%" move /y "%BACKUP%" "%TARGET%" >nul 2>&1',
  ')',
  'if %TRY% GEQ 45 goto :swap_failed',
  'ping -n 2 127.0.0.1 >nul',
  'goto :retry_swap',
  '',
  ':swap_ok',
  'if not "%LOG%"=="" echo [%date% %time%] [INFO] [updater-cmd] Swap succeeded on attempt %TRY%. Relaunching "%TARGET%" >> "%LOG%"',
  'if exist "%BACKUP%" del /f /q "%BACKUP%" >nul 2>&1',
  'if exist "%STAGED%" del /f /q "%STAGED%" >nul 2>&1',
  'if "%POKEIDLE_SKIP_RELAUNCH%"=="" start "" "%TARGET%"',
  'goto :cleanup',
  '',
  ':swap_failed',
  'if not "%LOG%"=="" echo [%date% %time%] [ERROR] [updater-cmd] Failed to replace "%TARGET%" after %TRY% attempts >> "%LOG%"',
  'if exist "%BACKUP%" if not exist "%TARGET%" move /y "%BACKUP%" "%TARGET%" >nul 2>&1',
  'goto :cleanup',
  '',
  ':fail_args',
  'if not "%LOG%"=="" echo [%date% %time%] [ERROR] [updater-cmd] Missing TARGET or STAGED env vars >> "%LOG%"',
  'goto :cleanup',
  '',
  ':fail_missing',
  'if not "%LOG%"=="" echo [%date% %time%] [ERROR] [updater-cmd] Staged file not found: "%STAGED%" >> "%LOG%"',
  'goto :cleanup',
  '',
  ':cleanup',
  'del /f /q "%~f0" >nul 2>&1',
  ''
].join('\r\n');

export const UPDATE_LOOP_WINDOW_MS = 10 * 60 * 1000;
export const MAX_UPDATE_ATTEMPTS_IN_WINDOW = 2;

export interface UpdateAttemptRecord {
  version: string;
  attempts: number;
  lastAttemptAt: number;
}

export function readUpdateAttemptRecord(stateFile: string): UpdateAttemptRecord | null {
  try {
    if (!fs.existsSync(stateFile)) return null;
    const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8')) as Partial<UpdateAttemptRecord>;
    if (
      typeof parsed.version === 'string' &&
      typeof parsed.attempts === 'number' &&
      typeof parsed.lastAttemptAt === 'number'
    ) {
      return {
        version: parsed.version,
        attempts: parsed.attempts,
        lastAttemptAt: parsed.lastAttemptAt
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearUpdateAttemptRecord(stateFile: string): void {
  try {
    if (fs.existsSync(stateFile)) fs.unlinkSync(stateFile);
  } catch {
    // ignore
  }
}

export function shouldBlockUpdateLoop(
  stateFile: string,
  targetVersion: string,
  nowMs: number = Date.now()
): { blocked: boolean; attempts: number } {
  const rec = readUpdateAttemptRecord(stateFile);
  if (!rec || rec.version !== targetVersion) {
    return { blocked: false, attempts: 0 };
  }
  if (nowMs - rec.lastAttemptAt > UPDATE_LOOP_WINDOW_MS) {
    return { blocked: false, attempts: 0 };
  }
  return {
    blocked: rec.attempts >= MAX_UPDATE_ATTEMPTS_IN_WINDOW,
    attempts: rec.attempts
  };
}

export function recordUpdateAttempt(
  stateFile: string,
  targetVersion: string,
  nowMs: number = Date.now()
): UpdateAttemptRecord {
  const prev = readUpdateAttemptRecord(stateFile);
  const withinWindow =
    prev && prev.version === targetVersion && nowMs - prev.lastAttemptAt <= UPDATE_LOOP_WINDOW_MS;
  const next: UpdateAttemptRecord = {
    version: targetVersion,
    attempts: withinWindow ? prev.attempts + 1 : 1,
    lastAttemptAt: nowMs
  };
  try {
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    fs.writeFileSync(stateFile, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // ignore
  }
  return next;
}

export function resolvePortableExecutablePath(
  env: NodeJS.ProcessEnv = process.env
): string | null {
  const candidate = (env.PORTABLE_EXECUTABLE_FILE || '').trim();
  if (!candidate) return null;
  if (!path.isAbsolute(candidate) || !candidate.toLowerCase().endsWith('.exe')) {
    return null;
  }
  return fs.existsSync(candidate) ? candidate : null;
}

export async function verifyDownloadedExe(
  filePath: string,
  expectedSha256: string | null
): Promise<{ ok: boolean; reason?: string }> {
  if (!fs.existsSync(filePath)) {
    return { ok: false, reason: 'Arquivo baixado não encontrado.' };
  }

  const stat = fs.statSync(filePath);
  if (stat.size < 1_000_000) {
    return { ok: false, reason: 'Arquivo baixado está incompleto ou corrompido.' };
  }

  // Verify Windows PE header ('MZ')
  const fd = fs.openSync(filePath, 'r');
  try {
    const header = Buffer.alloc(2);
    fs.readSync(fd, header, 0, 2, 0);
    if (header[0] !== 0x4d || header[1] !== 0x5a) {
      return { ok: false, reason: 'Arquivo baixado não é um executável Windows válido.' };
    }
  } finally {
    fs.closeSync(fd);
  }

  if (expectedSha256) {
    const actualHash = await new Promise<string>((resolve, reject) => {
      const hash = crypto.createHash('sha256');
      const stream = fs.createReadStream(filePath);
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex').toLowerCase()));
      stream.on('error', reject);
    });
    if (actualHash !== expectedSha256.toLowerCase()) {
      return {
        ok: false,
        reason: 'Falha na verificação SHA-256 do executável (download descartado por segurança).'
      };
    }
  }

  return { ok: true };
}
