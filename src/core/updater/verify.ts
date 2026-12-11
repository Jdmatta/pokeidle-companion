import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Static, injection-free, zero-console Windows VBScript swapper executed via
 * `wscript.exe //B //Nologo`.
 *
 * Why wscript.exe instead of cmd.exe or PowerShell:
 * 1. `powershell.exe` spawned with `{ detached: true, stdio: 'ignore' }` exits
 *    immediately with code 0 on Windows without executing the script.
 * 2. `cmd.exe` running `tasklist | find` + `ping` spawns console subprocesses
 *    that trigger visible Windows 11 Terminal (`wt.exe`) windows and hang on
 *    `find "<pid>"` when stdio is detached.
 * 3. `wscript.exe` is a native Windows GUI subsystem binary (zero console
 *    allocation, zero Windows Terminal popups). It checks PID exit via in-process
 *    WMI COM, sleeps natively via `WScript.Sleep`, reads Unicode/special-char
 *    paths safely from `WScript.Shell.Environment("Process")` (never expanding
 *    `%` inside paths), swaps atomically with `.old` rollback via
 *    `Scripting.FileSystemObject`, relaunches the updated exe cleanly, logs to
 *    `app.log`, and deletes itself.
 */
export const IN_PLACE_SWAP_VBS = [
  'Option Explicit',
  'Dim fso, sh, procEnv, target, staged, oldPidRaw, logPath, skipRelaunch, backup',
  'Set fso = CreateObject("Scripting.FileSystemObject")',
  'Set sh = CreateObject("WScript.Shell")',
  'Set procEnv = sh.Environment("Process")',
  'target = procEnv("POKEIDLE_TARGET_EXE")',
  'staged = procEnv("POKEIDLE_STAGED_EXE")',
  'oldPidRaw = procEnv("POKEIDLE_OLD_PID")',
  'logPath = procEnv("POKEIDLE_UPDATE_LOG")',
  'skipRelaunch = procEnv("POKEIDLE_SKIP_RELAUNCH")',
  'backup = target & ".old"',
  '',
  'Sub LogLine(lvl, msg)',
  '  If logPath = "" Then Exit Sub',
  '  On Error Resume Next',
  '  Dim f, ts',
  '  ts = Year(Now) & "-" & Right("0" & Month(Now), 2) & "-" & Right("0" & Day(Now), 2) & " " & Right("0" & Hour(Now), 2) & ":" & Right("0" & Minute(Now), 2) & ":" & Right("0" & Second(Now), 2)',
  '  Set f = fso.OpenTextFile(logPath, 8, True)',
  '  If Err.Number = 0 Then',
  '    f.WriteLine "[" & ts & "] [" & lvl & "] [updater-vbs] " & msg',
  '    f.Close',
  '  End If',
  '  Err.Clear',
  '  On Error GoTo 0',
  'End Sub',
  '',
  'Function IsPidAlive(pidNum)',
  '  IsPidAlive = False',
  '  If pidNum <= 0 Then Exit Function',
  '  On Error Resume Next',
  '  Dim wmi, procs',
  '  Set wmi = GetObject("winmgmts:\\\\.\\root\\cimv2")',
  '  If Err.Number = 0 Then',
  '    Set procs = wmi.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE ProcessId = " & CStr(pidNum))',
  '    If Err.Number = 0 And procs.Count > 0 Then IsPidAlive = True',
  '  End If',
  '  Err.Clear',
  '  On Error GoTo 0',
  'End Function',
  '',
  'Sub SelfDelete()',
  '  On Error Resume Next',
  '  If fso.FileExists(WScript.ScriptFullName) Then fso.DeleteFile WScript.ScriptFullName, True',
  '  Err.Clear',
  '  On Error GoTo 0',
  'End Sub',
  '',
  'LogLine "INFO", "Starting silent in-place swap for " & target',
  'If target = "" Or staged = "" Then',
  '  LogLine "ERROR", "Missing POKEIDLE_TARGET_EXE or POKEIDLE_STAGED_EXE"',
  '  SelfDelete',
  '  WScript.Quit 1',
  'End If',
  'If Not fso.FileExists(staged) Then',
  '  LogLine "ERROR", "Staged file not found: " & staged',
  '  SelfDelete',
  '  WScript.Quit 1',
  'End If',
  '',
  'Dim oldPid, waited',
  'oldPid = 0',
  'If IsNumeric(oldPidRaw) Then oldPid = CLng(oldPidRaw)',
  'waited = 0',
  'Do While oldPid > 0 And waited < 20',
  '  If Not IsPidAlive(oldPid) Then Exit Do',
  '  WScript.Sleep 1000',
  '  waited = waited + 1',
  'Loop',
  '',
  'WScript.Sleep 1500',
  '',
  'Dim attempt, swapped, copyErr',
  'swapped = False',
  'For attempt = 1 To 45',
  '  On Error Resume Next',
  '  Err.Clear',
  '  If fso.FileExists(backup) Then fso.DeleteFile backup, True',
  '  Err.Clear',
  '  If fso.FileExists(target) Then fso.MoveFile target, backup',
  '  If Err.Number = 0 And Not fso.FileExists(target) Then',
  '    fso.CopyFile staged, target, True',
  '    copyErr = Err.Number',
  '    If copyErr = 0 And fso.FileExists(target) Then',
  '      swapped = True',
  '      On Error GoTo 0',
  '      Exit For',
  '    End If',
  '    Err.Clear',
  '    If fso.FileExists(backup) And Not fso.FileExists(target) Then fso.MoveFile backup, target',
  '  End If',
  '  Err.Clear',
  '  On Error GoTo 0',
  '  WScript.Sleep 1000',
  'Next',
  '',
  'If swapped Then',
  '  LogLine "INFO", "Swap succeeded on attempt " & CStr(attempt) & ". Relaunching " & target',
  '  On Error Resume Next',
  '  If fso.FileExists(backup) Then fso.DeleteFile backup, True',
  '  If fso.FileExists(staged) Then fso.DeleteFile staged, True',
  '  If skipRelaunch = "" Then sh.Run Chr(34) & target & Chr(34), 1, False',
  '  Err.Clear',
  '  On Error GoTo 0',
  'Else',
  '  LogLine "ERROR", "Failed to replace " & target & " after 45 attempts"',
  '  On Error Resume Next',
  '  If fso.FileExists(backup) And Not fso.FileExists(target) Then fso.MoveFile backup, target',
  '  Err.Clear',
  '  On Error GoTo 0',
  'End If',
  '',
  'SelfDelete',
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
