import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Static, injection-free PowerShell script that waits for the running Electron
 * + NSIS portable stub processes to release the file lock on PokeIdle-Companion.exe,
 * atomically swaps the staged binary into the exact same path (with .old rollback),
 * relaunches the updated .exe, and removes itself.
 *
 * All paths come strictly from environment variables (never interpolated into code).
 */
export const IN_PLACE_SWAP_PS1 = `$ErrorActionPreference = 'Stop'
$target = $env:POKEIDLE_TARGET_EXE
$staged = $env:POKEIDLE_STAGED_EXE
$oldPid = 0
[void][int]::TryParse($env:POKEIDLE_OLD_PID, [ref]$oldPid)

if (-not $target -or -not $staged) { exit 1 }
if (-not (Test-Path -LiteralPath $staged)) { exit 1 }

# 1. Wait up to 20s for the Electron child process to exit
if ($oldPid -gt 0) {
  for ($i = 0; $i -lt 40; $i++) {
    if (-not (Get-Process -Id $oldPid -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 500
  }
}

$backup = "$target.old"
$swapped = $false

# 2. Retry renaming the portable .exe for up to 45s (waits for NSIS stub to unlock)
for ($attempt = 0; $attempt -lt 90; $attempt++) {
  try {
    if (Test-Path -LiteralPath $backup) {
      Remove-Item -LiteralPath $backup -Force -ErrorAction SilentlyContinue
    }
    if (Test-Path -LiteralPath $target) {
      Move-Item -LiteralPath $target -Destination $backup -Force
    }
    try {
      Move-Item -LiteralPath $staged -Destination $target -Force
      $swapped = $true
      break
    } catch {
      # Rollback immediately if placing new binary failed
      if ((Test-Path -LiteralPath $backup) -and -not (Test-Path -LiteralPath $target)) {
        Move-Item -LiteralPath $backup -Destination $target -Force -ErrorAction SilentlyContinue
      }
      throw
    }
  } catch {
    Start-Sleep -Milliseconds 500
  }
}

if ($swapped) {
  Remove-Item -LiteralPath $backup -Force -ErrorAction SilentlyContinue
  Start-Process -FilePath $target
}

# Cleanup self
try { Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue } catch {}
`;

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
