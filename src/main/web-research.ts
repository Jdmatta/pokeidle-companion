/**
 * Lightweight, safe community web researcher for the PokeIdle Specialist Agent.
 *
 * Queries ONLY allowlisted HTTPS endpoints (DuckDuckGo Lite HTML + Reddit JSON search)
 * scoped strictly to `pokeidle.io`, caches results for 15 minutes, filters out unrelated
 * games (e.g. old `poke-idle.github.io` Prestige threads), and gracefully degrades to
 * empty results if offline or rate-limited.
 */

export interface WebResearchHit {
  title: string;
  snippet: string;
  url: string;
  source: string;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 5500;
const cache = new Map<string, { expiresAt: number; hits: WebResearchHit[] }>();

const ALLOWED_FETCH_HOSTS = new Set([
  'html.duckduckgo.com',
  'lite.duckduckgo.com',
  'www.reddit.com'
]);

const UNRELATED_GAME_MARKERS = /\b(poke-idle\.github\.io|prestige\s+\d+|sky\s+pillar\s+top|safari\s+zone\s+area\s+6)\b/i;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function unwrapDuckDuckGoRedirect(rawHref: string): string {
  try {
    if (rawHref.startsWith('//')) rawHref = `https:${rawHref}`;
    const parsed = new URL(rawHref);
    const uddg = parsed.searchParams.get('uddg');
    if (uddg && isSafeHttpsUrl(uddg)) return uddg;
    return isSafeHttpsUrl(rawHref) ? rawHref : '';
  } catch {
    return '';
  }
}

function detectSourceLabel(rawUrl: string): string {
  try {
    const host = new URL(rawUrl).hostname.replace(/^www\./, '');
    if (host.includes('youtube.com') || host.includes('youtu.be')) return 'YouTube';
    if (host.includes('reddit.com')) return 'Reddit';
    if (host.includes('pokeidle.blog.br')) return 'PokeIdle Blog BR';
    if (host.includes('pokeidleguide.io')) return 'PokeIdle Guide';
    return host;
  } catch {
    return 'Web';
  }
}

async function fetchTextSafe(url: string): Promise<string | null> {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !ALLOWED_FETCH_HOSTS.has(parsed.hostname)) {
      return null;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'PokeIdle-Companion/2.1 (Community Research; +https://github.com/Jdmatta/pokeidle-companion)',
          Accept: 'text/html,application/json'
        },
        signal: controller.signal
      });
      if (!res.ok) return null;
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

async function searchDuckDuckGo(query: string): Promise<WebResearchHit[]> {
  const fullQuery = `"pokeidle.io" ${query}`.slice(0, 140);
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(fullQuery)}`;
  const html = await fetchTextSafe(url);
  if (!html) return [];

  const hits: WebResearchHit[] = [];
  const linkRegex = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  const snippetRegex = /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/div>/gi;

  const links: Array<{ url: string; title: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = linkRegex.exec(html)) !== null && links.length < 8) {
    const cleanUrl = unwrapDuckDuckGoRedirect(m[1]);
    const cleanTitle = decodeHtmlEntities(m[2]);
    if (cleanUrl && cleanTitle) {
      links.push({ url: cleanUrl, title: cleanTitle });
    }
  }

  const snippets: string[] = [];
  while ((m = snippetRegex.exec(html)) !== null && snippets.length < 8) {
    snippets.push(decodeHtmlEntities(m[1] || m[2] || ''));
  }

  for (let i = 0; i < links.length; i++) {
    const title = links[i].title;
    const snippet = snippets[i] || '';
    const combined = `${title} ${snippet}`;
    if (UNRELATED_GAME_MARKERS.test(combined)) continue;
    hits.push({
      title,
      snippet: snippet.slice(0, 260),
      url: links[i].url,
      source: detectSourceLabel(links[i].url)
    });
  }

  return hits.slice(0, 4);
}

async function searchReddit(query: string): Promise<WebResearchHit[]> {
  const fullQuery = `"pokeidle.io" ${query}`.slice(0, 120);
  const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(fullQuery)}&sort=relevance&limit=4`;
  const text = await fetchTextSafe(url);
  if (!text) return [];

  try {
    const parsed = JSON.parse(text) as {
      data?: {
        children?: Array<{
          data?: {
            title?: string;
            selftext?: string;
            permalink?: string;
          };
        }>;
      };
    };
    const hits: WebResearchHit[] = [];
    for (const child of parsed.data?.children ?? []) {
      const d = child.data;
      if (!d?.title || !d?.permalink) continue;
      const snippet = (d.selftext || '').replace(/\s+/g, ' ').trim().slice(0, 240);
      if (UNRELATED_GAME_MARKERS.test(`${d.title} ${snippet}`)) continue;
      hits.push({
        title: d.title.slice(0, 140),
        snippet,
        url: `https://www.reddit.com${d.permalink}`,
        source: 'Reddit'
      });
    }
    return hits.slice(0, 2);
  } catch {
    return [];
  }
}

export async function searchPokeIdleCommunityWeb(query: string): Promise<WebResearchHit[]> {
  const cleaned = query
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);

  if (cleaned.length < 3) return [];

  const cacheKey = cleaned.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.hits;
  }

  const [ddgHits, redditHits] = await Promise.all([
    searchDuckDuckGo(cleaned),
    searchReddit(cleaned)
  ]);

  const seenUrls = new Set<string>();
  const merged: WebResearchHit[] = [];
  for (const h of [...ddgHits, ...redditHits]) {
    if (!seenUrls.has(h.url)) {
      seenUrls.add(h.url);
      merged.push(h);
    }
  }

  const finalHits = merged.slice(0, 4);
  cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, hits: finalHits });
  return finalHits;
}
