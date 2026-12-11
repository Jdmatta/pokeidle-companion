import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  isAllowedGitHubDownloadUrl,
  isNewerVersion,
  parseSemver,
  parseSha256File,
  pickReleaseAssets
} from '../src/core/updater/version';
import {
  IN_PLACE_SWAP_PS1,
  resolvePortableExecutablePath,
  verifyDownloadedExe
} from '../src/core/updater/verify';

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

describe('Downloaded executable verification & in-place swap safety', () => {
  it('validates PE MZ header and exact SHA-256 digest', async () => {
    const dir = makeTempDir();
    const exeFile = path.join(dir, 'PokeIdle-Companion.exe');

    // Create a 1.1 MB mock Windows PE file starting with 'MZ'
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

    // Corrupt PE header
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

  it('uses env vars with rollback protection in the static in-place swapper script', () => {
    expect(IN_PLACE_SWAP_PS1).toContain('$env:POKEIDLE_TARGET_EXE');
    expect(IN_PLACE_SWAP_PS1).toContain('$env:POKEIDLE_STAGED_EXE');
    expect(IN_PLACE_SWAP_PS1).toContain('Move-Item -LiteralPath $backup -Destination $target');
    expect(IN_PLACE_SWAP_PS1).toContain('Start-Process -FilePath $target');
  });
});
