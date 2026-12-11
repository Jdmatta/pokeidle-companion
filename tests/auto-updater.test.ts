import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createFileLogger } from '../src/core/logger';
import {
  clearUpdateAttemptRecord,
  IN_PLACE_SWAP_CMD,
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
    fs.rmSync(dir, { recursive: true, force: true });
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

  it('uses detached cmd.exe env-var swapper with rollback and no delayed expansion', () => {
    expect(IN_PLACE_SWAP_CMD).toContain('setlocal disabledelayedexpansion');
    expect(IN_PLACE_SWAP_CMD).toContain('POKEIDLE_TARGET_EXE');
    expect(IN_PLACE_SWAP_CMD).toContain('POKEIDLE_STAGED_EXE');
    expect(IN_PLACE_SWAP_CMD).toContain('POKEIDLE_UPDATE_LOG');
    expect(IN_PLACE_SWAP_CMD).toContain('copy /y /b "%STAGED%" "%TARGET%"');
    expect(IN_PLACE_SWAP_CMD).toContain('start "" "%TARGET%"');
  });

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
