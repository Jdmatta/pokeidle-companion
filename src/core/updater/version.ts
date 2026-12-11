export interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
  size?: number;
}

export interface GitHubReleasePayload {
  tag_name?: string;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubReleaseAsset[];
}

export interface ResolvedReleaseUpdate {
  version: string;
  releaseUrl: string;
  exeAsset: GitHubReleaseAsset;
  sha256Asset: GitHubReleaseAsset | null;
}

const ALLOWED_GITHUB_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com'
]);

export function parseSemver(raw: string | null | undefined): [number, number, number] | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0];
  const m = cleaned.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function isNewerVersion(remoteTag: string, currentVersion: string): boolean {
  const remote = parseSemver(remoteTag);
  const current = parseSemver(currentVersion);
  if (!remote || !current) return false;
  if (remote[0] !== current[0]) return remote[0] > current[0];
  if (remote[1] !== current[1]) return remote[1] > current[1];
  return remote[2] > current[2];
}

export function isAllowedGitHubDownloadUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_GITHUB_HOSTS.has(host) || host.endsWith('.githubusercontent.com');
  } catch {
    return false;
  }
}

export function parseSha256File(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.trim().match(/\b([a-fA-F0-9]{64})\b/);
  return match ? match[1].toLowerCase() : null;
}

export function pickReleaseAssets(
  payload: GitHubReleasePayload | null | undefined
): ResolvedReleaseUpdate | null {
  if (!payload || payload.draft || payload.prerelease) return null;
  const semver = parseSemver(payload.tag_name);
  if (!semver) return null;
  const version = semver.join('.');
  const assets = Array.isArray(payload.assets) ? payload.assets : [];

  // Prefer fixed filename PokeIdle-Companion.exe, fallback to legacy versioned portable exe
  const exeAsset =
    assets.find(
      (a) =>
        a?.name?.toLowerCase() === 'pokeidle-companion.exe' &&
        isAllowedGitHubDownloadUrl(a.browser_download_url)
    ) ??
    assets.find(
      (a) =>
        /^pokeidle-companion.*\.exe$/i.test(a?.name ?? '') &&
        isAllowedGitHubDownloadUrl(a.browser_download_url)
    );

  if (!exeAsset) return null;

  const sha256Asset =
    assets.find(
      (a) =>
        a?.name?.toLowerCase() === `${exeAsset.name.toLowerCase()}.sha256` &&
        isAllowedGitHubDownloadUrl(a.browser_download_url)
    ) ??
    assets.find(
      (a) =>
        /\.sha256$/i.test(a?.name ?? '') && isAllowedGitHubDownloadUrl(a.browser_download_url)
    ) ??
    null;

  return {
    version,
    releaseUrl:
      typeof payload.html_url === 'string' && isAllowedGitHubDownloadUrl(payload.html_url)
        ? payload.html_url
        : `https://github.com/Jdmatta/pokeidle-companion/releases/tag/v${version}`,
    exeAsset,
    sha256Asset
  };
}
