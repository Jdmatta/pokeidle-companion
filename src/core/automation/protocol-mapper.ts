import {
  AccountTelemetry,
  HuntCatalogEntry,
  InventorySnapshot,
  NpcItemId,
  PokemonType
} from '../types';
import { parseLivePlatformSnapshot, RawServerLiveData } from '../wiki/lives';
import { ALL_TYPES } from '../wiki/types';

export interface ServerShopEntry {
  npcItemId: NpcItemId;
  kind: 'item' | 'ball';
  serverId: number;
  name: string;
  price: number;
}

export interface ServerCatalogIndex {
  byNpcItemId: Partial<Record<NpcItemId, ServerShopEntry>>;
  byServerItemId: Record<number, NpcItemId>;
  byServerBallId: Record<number, NpcItemId>;
  hunts: HuntCatalogEntry[];
  huntsBySlug: Record<string, HuntCatalogEntry>;
}

export interface RawWelcomePayload {
  hunts?: Array<{
    slug?: string;
    nome?: string;
    name?: string;
    nivel?: number;
    level?: number;
    tipos?: string[];
    types?: string[];
    regiao?: string;
    region?: string;
    outland?: boolean;
  }>;
  catalogoBolas?: Array<{
    id?: number;
    nome?: string;
    name?: string;
    priceGold?: number;
    compravel?: boolean;
  }>;
  itensNossos?: Array<{
    id?: number;
    name?: string;
    nome?: string;
    category?: string;
    npcPrice?: number;
  }>;
}

export interface RawServerEstado {
  level?: number;
  gold?: number;
  huntSlug?: string | null;
  noCentro?: boolean;
  balls?: Record<string, number>;
  items?: Record<string, number>;
  diaSazonal?: { tipo?: string; nome?: string } | null;
  casa?: { dentro?: unknown } | null;
  boss?: { arena?: unknown } | null;
  mistico?: unknown;
  safari?: { dentro?: boolean } | null;
  torre?: unknown;
  activePokemon?: {
    species?: string;
    level?: number | null;
    types?: string[];
    potency?: number;
    quality?: number;
    isShiny?: boolean;
    kills?: number;
  } | null;
  twitch?: RawServerLiveData | null;
  kick?: RawServerLiveData | null;
}

const VALID_TYPE_SET = new Set<string>(ALL_TYPES.map((t) => t.id));

export function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const INVALID_HUNT_PATTERNS: ReadonlyArray<RegExp> = [
  /ao\s*morrer/i,
  /morrer\s*\/?\s*reset/i,
  /reset\s*\/?\s*ao\s*morr/i,
  /^reset$/i,
  /voltar\s*[aà]\s*hunt/i,
  /centro\s*(de\s*cerulean|pok[ée]mon)/i,
  /escolha\s*(uma\s*)?[áa]rea/i,
  /escolha\s*no\s*mapa/i,
  /arena\s*(boss|m[íi]stica)/i,
  /torre\s*eterna/i,
  /^safari/i,
  /^casa\b/i,
  /desistir/i,
  /enfermeira\s*joy/i
];

export function isInvalidHuntLabel(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return true;
  const cleaned = raw.trim();
  if (cleaned.length < 2 || cleaned.length > 80) return true;
  if (/^\d+$/.test(cleaned)) return true;
  return INVALID_HUNT_PATTERNS.some((p) => p.test(cleaned));
}

export function stripHuntLabelSuffix(raw: string): string {
  return raw
    .replace(/\s*[·\-–—|]\s*(?:Nv|Lv)\.?\s*[\d.,]+.*$/i, '')
    .replace(/\s*\((?:Nv|Lv)\.?\s*[\d.,]+\).*$/i, '')
    .replace(/\s*·\s*Outland\s*\d+.*$/i, '')
    .trim();
}

const NAME_TO_NPC_ID: ReadonlyArray<[RegExp, NpcItemId]> = [
  [/\bsmall\s*potion\b|\bpocao\s*pequena\b/i, 'small_potion'],
  [/\bgreat\s*potion\b|\bpocao\s*media\b/i, 'great_potion'],
  [/\bultra\s*potion\b|\bultra\s*pocao\b/i, 'ultra_potion'],
  [/\bhyper\s*potion\b|\bhiper\s*pocao\b/i, 'hyper_potion'],
  [/\bultimate\s*potion\b|\bpocao\s*suprema\b/i, 'ultimate_potion'],
  [/\bgolden\s*potion\b|\bpocao\s*dourada\b/i, 'golden_potion'],
  [/\bmax\s*revive\b/i, 'max_revive'],
  [/\brevive\b/i, 'revive'],
  [/\bpoke\s*ball\b|\bpokeball\b|\bpokebola\b/i, 'poke_ball'],
  [/\bgreat\s*ball\b|\bgreatball\b/i, 'great_ball'],
  [/\bsuper\s*ball\b|\bsuperball\b/i, 'super_ball'],
  [/\bultra\s*ball\b|\bultraball\b/i, 'ultra_ball']
];

const PRICE_FALLBACK_HEAL: Record<number, NpcItemId> = {
  50: 'small_potion',
  150: 'great_potion',
  400: 'ultra_potion',
  800: 'hyper_potion',
  1500: 'ultimate_potion',
  2500: 'golden_potion'
};

const PRICE_FALLBACK_REVIVE: Record<number, NpcItemId> = {
  600: 'revive',
  5000: 'max_revive'
};

const PRICE_FALLBACK_BALL: Record<number, NpcItemId> = {
  5: 'poke_ball',
  20: 'great_ball',
  50: 'super_ball',
  130: 'ultra_ball'
};

export function mapServerItemToNpcId(input: {
  kind: 'item' | 'ball';
  category?: string;
  name?: string;
  price?: number;
}): NpcItemId | null {
  const norm = input.name ? normalizeText(input.name) : '';
  if (norm) {
    for (const [pattern, id] of NAME_TO_NPC_ID) {
      if (pattern.test(norm)) {
        if (input.kind === 'ball' && !id.endsWith('_ball')) continue;
        if (input.kind === 'item' && id.endsWith('_ball')) continue;
        return id;
      }
    }
  }

  const price = typeof input.price === 'number' ? Math.round(input.price) : 0;
  if (input.kind === 'ball' && price in PRICE_FALLBACK_BALL) {
    return PRICE_FALLBACK_BALL[price];
  }
  if (input.kind === 'item') {
    if (input.category === 'heal' && price in PRICE_FALLBACK_HEAL) {
      return PRICE_FALLBACK_HEAL[price];
    }
    if (input.category === 'revive' && price in PRICE_FALLBACK_REVIVE) {
      return PRICE_FALLBACK_REVIVE[price];
    }
  }
  return null;
}

export function buildServerCatalogIndex(welcome: RawWelcomePayload | null | undefined): ServerCatalogIndex {
  const byNpcItemId: Partial<Record<NpcItemId, ServerShopEntry>> = {};
  const byServerItemId: Record<number, NpcItemId> = {};
  const byServerBallId: Record<number, NpcItemId> = {};
  const hunts: HuntCatalogEntry[] = [];
  const huntsBySlug: Record<string, HuntCatalogEntry> = {};

  if (!welcome || typeof welcome !== 'object') {
    return { byNpcItemId, byServerItemId, byServerBallId, hunts, huntsBySlug };
  }

  for (const ball of welcome.catalogoBolas ?? []) {
    if (!ball || typeof ball.id !== 'number') continue;
    const price = Number(ball.priceGold) || 0;
    const name = String(ball.nome ?? ball.name ?? '');
    const npcItemId = mapServerItemToNpcId({ kind: 'ball', name, price });
    if (!npcItemId) continue;
    byServerBallId[ball.id] = npcItemId;
    if (ball.compravel !== false && price > 0) {
      byNpcItemId[npcItemId] = {
        npcItemId,
        kind: 'ball',
        serverId: ball.id,
        name: name || npcItemId,
        price
      };
    }
  }

  for (const item of welcome.itensNossos ?? []) {
    if (!item || typeof item.id !== 'number') continue;
    if (item.category !== 'heal' && item.category !== 'revive') continue;
    const price = Number(item.npcPrice) || 0;
    if (price <= 0) continue;
    const name = String(item.name ?? item.nome ?? '');
    const npcItemId = mapServerItemToNpcId({
      kind: 'item',
      category: item.category,
      name,
      price
    });
    if (!npcItemId) continue;
    byServerItemId[item.id] = npcItemId;
    byNpcItemId[npcItemId] = {
      npcItemId,
      kind: 'item',
      serverId: item.id,
      name: name || npcItemId,
      price
    };
  }

  for (const h of welcome.hunts ?? []) {
    if (!h || typeof h.slug !== 'string' || !h.slug.trim()) continue;
    const slug = h.slug.trim();
    const nome = String(h.nome ?? h.name ?? slug).trim();
    const nivel = Number(h.nivel ?? h.level ?? 1) || 1;
    const rawTypes = Array.isArray(h.tipos) ? h.tipos : Array.isArray(h.types) ? h.types : [];
    const types = rawTypes
      .map((t) => String(t).toUpperCase())
      .filter((t): t is PokemonType => VALID_TYPE_SET.has(t))
      .slice(0, 2);
    const entry: HuntCatalogEntry = {
      slug,
      nome,
      nivel,
      ...(types.length > 0 ? { types } : {}),
      ...(h.regiao || h.region ? { region: String(h.regiao || h.region) } : {}),
      ...(h.outland ? { isOutland: true } : {})
    };
    hunts.push(entry);
    huntsBySlug[slug] = entry;
  }

  return { byNpcItemId, byServerItemId, byServerBallId, hunts, huntsBySlug };
}

export function resolveHuntSlug(
  query: string | null | undefined,
  hunts: ReadonlyArray<HuntCatalogEntry>
): HuntCatalogEntry | null {
  if (!query || typeof query !== 'string' || hunts.length === 0) return null;
  const raw = query.trim();
  if (!raw || isInvalidHuntLabel(raw)) return null;

  // 1. Exact slug match
  const exactSlug = hunts.find((h) => h.slug.toLowerCase() === raw.toLowerCase());
  if (exactSlug) return exactSlug;

  // 2. Normalized exact name (with and without "· Nv X" suffix)
  const stripped = stripHuntLabelSuffix(raw);
  const normRaw = normalizeText(raw);
  const normStripped = normalizeText(stripped);

  const exactName = hunts.find((h) => {
    const nh = normalizeText(h.nome);
    return nh === normRaw || nh === normStripped;
  });
  if (exactName) return exactName;

  // 3. Slug normalized match
  const normSlug = hunts.find((h) => {
    const ns = normalizeText(h.slug);
    return ns === normRaw || ns === normStripped;
  });
  if (normSlug) return normSlug;

  // 4. Prefix match (prefer lowest level on tie for predictable early hunts)
  const startsMatches = hunts.filter((h) => {
    const nh = normalizeText(h.nome);
    return normStripped.length >= 2 && nh.startsWith(normStripped);
  });
  if (startsMatches.length > 0) {
    return [...startsMatches].sort((a, b) => a.nivel - b.nivel)[0];
  }

  // 5. Substring match
  const containsMatches = hunts.filter((h) => {
    const nh = normalizeText(h.nome);
    const ns = normalizeText(h.slug);
    return (
      normStripped.length >= 3 &&
      (nh.includes(normStripped) || ns.includes(normStripped))
    );
  });
  if (containsMatches.length > 0) {
    return [...containsMatches].sort((a, b) => a.nivel - b.nivel)[0];
  }

  return null;
}

export function extractTelemetryFromWsState(
  state: RawServerEstado | null | undefined,
  catalog: ServerCatalogIndex
): Partial<AccountTelemetry> {
  if (!state || typeof state !== 'object') return {};

  const out: Partial<AccountTelemetry> = {
    updatedAt: Date.now(),
    disconnected: false
  };

  if (typeof state.level === 'number' && Number.isFinite(state.level) && state.level >= 1) {
    out.trainerLevel = Math.floor(state.level);
  }

  if (typeof state.gold === 'number' && Number.isFinite(state.gold) && state.gold >= 0) {
    out.currentGold = Math.floor(state.gold);
  }

  // Exact official PokeIdle rule: naPracaDoCentro(e)
  const inSpecialArea =
    Boolean(state.boss?.arena) ||
    Boolean(state.mistico) ||
    Boolean(state.safari?.dentro) ||
    Boolean(state.casa?.dentro) ||
    Boolean(state.torre);

  out.inPokemonCenter = Boolean(state.noCentro) && !inSpecialArea;
  out.inSpecialArea = inSpecialArea;

  if (state.activePokemon && typeof state.activePokemon.species === 'string' && state.activePokemon.species.trim()) {
    const validTypes = (state.activePokemon.types ?? [])
      .map((t) => String(t).toUpperCase())
      .filter((t): t is PokemonType => VALID_TYPE_SET.has(t))
      .slice(0, 2);
    out.activePokemon = {
      species: state.activePokemon.species.trim(),
      level:
        typeof state.activePokemon.level === 'number' && Number.isFinite(state.activePokemon.level)
          ? Math.floor(state.activePokemon.level)
          : null,
      types: validTypes,
      potency:
        typeof state.activePokemon.potency === 'number' &&
        state.activePokemon.potency >= 1 &&
        state.activePokemon.potency <= 5
          ? (Math.floor(state.activePokemon.potency) as 1 | 2 | 3 | 4 | 5)
          : undefined,
      quality:
        typeof state.activePokemon.quality === 'number' && Number.isFinite(state.activePokemon.quality)
          ? state.activePokemon.quality
          : undefined,
      isShiny: Boolean(state.activePokemon.isShiny),
      kills:
        typeof state.activePokemon.kills === 'number' && Number.isFinite(state.activePokemon.kills)
          ? Math.floor(state.activePokemon.kills)
          : undefined
    };
  }

  const slug =
    typeof state.huntSlug === 'string' && state.huntSlug.trim() ? state.huntSlug.trim() : null;
  if (slug && !out.inPokemonCenter && !inSpecialArea) {
    out.huntSlug = slug;
    const huntMeta = catalog.huntsBySlug[slug];
    out.huntName = huntMeta ? huntMeta.nome : slug;
    out.huntLevel = huntMeta ? huntMeta.nivel : null;
  } else if (out.inPokemonCenter) {
    out.huntSlug = null;
    out.huntName = null;
    out.huntLevel = null;
  }

  const inventory: InventorySnapshot = {};
  let hasInv = false;

  if (state.items && typeof state.items === 'object') {
    for (const [serverIdStr, npcId] of Object.entries(catalog.byServerItemId)) {
      const qty = Number(state.items[serverIdStr] ?? 0);
      if (Number.isFinite(qty) && qty >= 0) {
        inventory[npcId] = Math.floor(qty);
        hasInv = true;
      }
    }
  }

  if (state.balls && typeof state.balls === 'object') {
    for (const [serverIdStr, npcId] of Object.entries(catalog.byServerBallId)) {
      const qty = Number(state.balls[serverIdStr] ?? 0);
      if (Number.isFinite(qty) && qty >= 0) {
        inventory[npcId] = Math.floor(qty);
        hasInv = true;
      }
    }
  }

  if (hasInv) {
    out.inventory = inventory;
  }

  const rawSeasonalType = state.diaSazonal?.tipo?.toUpperCase();
  if (rawSeasonalType && VALID_TYPE_SET.has(rawSeasonalType)) {
    out.seasonalType = rawSeasonalType as PokemonType;
    if (state.diaSazonal?.nome) {
      out.seasonalDayName = state.diaSazonal.nome;
    }
  }

  if (state.twitch !== undefined || state.kick !== undefined) {
    out.liveBonuses = {
      twitch: parseLivePlatformSnapshot('twitch', state.twitch),
      kick: parseLivePlatformSnapshot('kick', state.kick)
    };
  }

  return out;
}
