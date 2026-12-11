import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createFileLogger } from '../src/core/logger';
import {
  clearUpdateAttemptRecord,
  IN_PLACE_SWAP_VBS,
  recordUpdateAttempt,
  resolvePortableExecutablePath,
  shouldBlockUpdateLoop,
  verifyDownloadedExe
} from '../src/core/updater/verify';
import {
  isAllowedGitHubDownloadUrl,
  isNewerVersion,
  parseSemver,
  parseSha256File,
  pickReleaseAssets
} from '../src/core/updater/version';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pokeidle-upd-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // ignore transient Windows handle release in temp cleanup
    }
  }
});

describe('Auto-updater semver, host allowlist & asset selection', () => {
  it('compares semantic versions numerically', () => {
    expect(parseSemver('v1.10.2')).toEqual([1, 10, 2]);
    expect(isNewerVersion('v1.1.0', '1.0.1')).toBe(true);
    expect(isNewerVersion('v1.10.0', '1.2.9')).toBe(true);
    expect(isNewerVersion('v1.1.0', '1.1.0')).toBe(false);
    expect(isNewerVersion('v1.0.9', '1.1.0')).toBe(false);
    expect(isNewerVersion('invalid', '1.0.0')).toBe(false);
  });

  it('allows only HTTPS downloads from official GitHub hosts', () => {
    expect(
      isAllowedGitHubDownloadUrl(
        'https://github.com/Jdmatta/pokeidle-companion/releases/download/v1.1.0/PokeIdle-Companion.exe'
      )
    ).toBe(true);
    expect(
      isAllowedGitHubDownloadUrl('https://objects.githubusercontent.com/github-production-release-asset/123')
    ).toBe(true);
    expect(isAllowedGitHubDownloadUrl('http://github.com/file.exe')).toBe(false);
    expect(isAllowedGitHubDownloadUrl('https://evil.example.com/PokeIdle-Companion.exe')).toBe(false);
  });

  it('picks fixed PokeIdle-Companion.exe and its .sha256 sidecar while skipping drafts', () => {
    expect(pickReleaseAssets({ tag_name: 'v1.2.0', draft: true, assets: [] })).toBeNull();

    const picked = pickReleaseAssets({
      tag_name: 'v1.2.0',
      html_url: 'https://github.com/Jdmatta/pokeidle-companion/releases/tag/v1.2.0',
      assets: [
        {
          name: 'PokeIdle-Companion-1.2.0-portable.exe',
          browser_download_url:
            'https://github.com/Jdmatta/pokeidle-companion/releases/download/v1.2.0/PokeIdle-Companion-1.2.0-portable.exe'
        },
        {
          name: 'PokeIdle-Companion.exe',
          browser_download_url:
            'https://github.com/Jdmatta/pokeidle-companion/releases/download/v1.2.0/PokeIdle-Companion.exe'
        },
        {
          name: 'PokeIdle-Companion.exe.sha256',
          browser_download_url:
            'https://github.com/Jdmatta/pokeidle-companion/releases/download/v1.2.0/PokeIdle-Companion.exe.sha256'
        }
      ]
    });

    expect(picked?.version).toBe('1.2.0');
    expect(picked?.exeAsset.name).toBe('PokeIdle-Companion.exe');
    expect(picked?.sha256Asset?.name).toBe('PokeIdle-Companion.exe.sha256');
  });

  it('parses SHA-256 sidecar format', () => {
    const sample = 'a'.repeat(64);
    expect(parseSha256File(`${sample}  PokeIdle-Companion.exe\n`)).toBe(sample);
    expect(parseSha256File('not-a-hash')).toBeNull();
  });
});

describe('Downloaded executable verification, loop guard & rotating file logger', () => {
  it('validates PE MZ header and exact SHA-256 digest', async () => {
    const dir = makeTempDir();
    const exeFile = path.join(dir, 'PokeIdle-Companion.exe');

    const buf = Buffer.alloc(1_100_000, 0x90);
    buf[0] = 0x4d;
    buf[1] = 0x5a;
    fs.writeFileSync(exeFile, buf);

    const goodHash = crypto.createHash('sha256').update(buf).digest('hex');
    const okRes = await verifyDownloadedExe(exeFile, goodHash);
    expect(okRes.ok).toBe(true);

    const badHashRes = await verifyDownloadedExe(exeFile, '0'.repeat(64));
    expect(badHashRes.ok).toBe(false);
    expect(badHashRes.reason).toMatch(/SHA-256/i);

    buf[0] = 0x00;
    fs.writeFileSync(exeFile, buf);
    const nonPeRes = await verifyDownloadedExe(exeFile, null);
    expect(nonPeRes.ok).toBe(false);
    expect(nonPeRes.reason).toMatch(/Windows válido/i);
  });

  it('resolves PORTABLE_EXECUTABLE_FILE only when absolute, .exe, and existing', () => {
    const dir = makeTempDir();
    const fakeExe = path.join(dir, 'PokeIdle-Companion.exe');
    fs.writeFileSync(fakeExe, 'MZ');

    expect(resolvePortableExecutablePath({ PORTABLE_EXECUTABLE_FILE: fakeExe })).toBe(fakeExe);
    expect(resolvePortableExecutablePath({ PORTABLE_EXECUTABLE_FILE: 'relative.exe' })).toBeNull();
    expect(resolvePortableExecutablePath({ PORTABLE_EXECUTABLE_FILE: path.join(dir, 'missing.exe') })).toBeNull();
    expect(resolvePortableExecutablePath({})).toBeNull();
  });

  it('uses silent zero-console wscript.exe VBScript swapper with process env vars and rollback', () => {
    expect(IN_PLACE_SWAP_VBS).toContain('sh.Environment("Process")');
    expect(IN_PLACE_SWAP_VBS).toContain('POKEIDLE_TARGET_EXE');
    expect(IN_PLACE_SWAP_VBS).toContain('POKEIDLE_STAGED_EXE');
    expect(IN_PLACE_SWAP_VBS).toContain('POKEIDLE_UPDATE_LOG');
    expect(IN_PLACE_SWAP_VBS).toContain('Win32_Process');
    expect(IN_PLACE_SWAP_VBS).toContain('fso.CopyFile staged, target, True');
    expect(IN_PLACE_SWAP_VBS).not.toContain('tasklist');
    expect(IN_PLACE_SWAP_VBS).not.toContain('ping ');
  });

  it.runIf(process.platform === 'win32')(
    'executes silent detached wscript.exe in-place swap cleanly on Windows with live PID wait',
    async () => {
      const dir = makeTempDir();
      const targetDir = path.join(dir, 'My App! Folder');
      fs.mkdirSync(targetDir, { recursive: true });
      const targetExe = path.join(targetDir, 'PokeIdle-Companion.exe');
      const stagedExe = path.join(dir, 'PokeIdle-Companion-staged.exe');
      const logFile = path.join(dir, 'app.log');
      const vbsPath = path.join(dir, 'test-swap.vbs');

      fs.writeFileSync(targetExe, 'OLD_VERSION_BINARY', 'utf8');
      fs.writeFileSync(stagedExe, 'NEW_VERSION_BINARY_201', 'utf8');
      fs.writeFileSync(vbsPath, IN_PLACE_SWAP_VBS, 'utf8');

      // Spawn a tiny real child process that exits after 600ms to test live WMI PID waiting
      const shortLived = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 600)'], {
        stdio: 'ignore',
        windowsHide: true
      });
      const oldPid = shortLived.pid ?? 0;

      const wscriptExe = path.join(
        process.env.SystemRoot || 'C:\\Windows',
        'System32',
        'wscript.exe'
      );
      const child = spawn(wscriptExe, ['//B', '//Nologo', vbsPath], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        cwd: os.tmpdir(),
        env: {
          ...process.env,
          POKEIDLE_TARGET_EXE: targetExe,
          POKEIDLE_STAGED_EXE: stagedExe,
          POKEIDLE_OLD_PID: String(oldPid),
          POKEIDLE_UPDATE_LOG: logFile,
          POKEIDLE_SKIP_RELAUNCH: '1'
        }
      });
      child.unref();

      const deadline = Date.now() + 15_000;
      while (Date.now() < deadline) {
        if (
          fs.existsSync(targetExe) &&
          fs.readFileSync(targetExe, 'utf8') === 'NEW_VERSION_BINARY_201' &&
          !fs.existsSync(vbsPath)
        ) {
          break;
        }
        await new Promise((r) => setTimeout(r, 200));
      }

      expect(fs.readFileSync(targetExe, 'utf8')).toBe('NEW_VERSION_BINARY_201');
      expect(fs.existsSync(stagedExe)).toBe(false);
      expect(fs.existsSync(`${targetExe}.old`)).toBe(false);
      expect(fs.existsSync(vbsPath)).toBe(false);
      expect(fs.readFileSync(logFile, 'utf8')).toContain('[updater-vbs] Swap succeeded');
    },
    20_000
  );

  it('blocks repeated update restart loops on the same version', () => {
    const dir = makeTempDir();
    const stateFile = path.join(dir, 'attempt-state.json');
    const t0 = 1_700_000_000_000;

    expect(shouldBlockUpdateLoop(stateFile, '1.3.1', t0).blocked).toBe(false);
    recordUpdateAttempt(stateFile, '1.3.1', t0);
    expect(shouldBlockUpdateLoop(stateFile, '1.3.1', t0 + 10_000).blocked).toBe(false);
    recordUpdateAttempt(stateFile, '1.3.1', t0 + 20_000);
    expect(shouldBlockUpdateLoop(stateFile, '1.3.1', t0 + 30_000)).toEqual({
      blocked: true,
      attempts: 2
    });
    // Different target version or cleared record is not blocked
    expect(shouldBlockUpdateLoop(stateFile, '1.3.2', t0 + 30_000).blocked).toBe(false);
    clearUpdateAttemptRecord(stateFile);
    expect(shouldBlockUpdateLoop(stateFile, '1.3.1', t0 + 30_000).blocked).toBe(false);
  });

  it('writes timestamped logs and rotates cleanly when exceeding maxBytes', () => {
    const dir = makeTempDir();
    const logPath = path.join(dir, 'logs', 'app.log');
    const logger = createFileLogger(logPath, 200);

    logger.info('app', 'First boot', { version: '1.3.1' });
    logger.warn('updater', 'Sample warning line with enough bytes to trigger rotation soon');
    logger.error('updater', 'Second long line to push past 200 bytes cleanly');
    logger.info('app', 'After rotation entry');

    const recent = logger.readRecent(10);
    expect(recent).toContain('After rotation entry');
    expect(fs.existsSync(`${logPath}.1`)).toBe(true);
  });
});
