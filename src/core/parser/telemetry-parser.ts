import { isInvalidHuntLabel, stripHuntLabelSuffix } from '../automation/protocol-mapper';
import { AccountTelemetry, InventorySnapshot, NpcItemId } from '../types';
import { findSeasonalTypeByDayName } from '../wiki/types';

export function parseCompactNumber(raw: string): number | null {
  const cleaned = raw.trim().toUpperCase();
  const suffixMatch = cleaned.match(/^([\d.,]+)\s*([KMBT])?$/);
  if (!suffixMatch) return null;

  let numStr = suffixMatch[1];
  const suffix = suffixMatch[2];
  if (suffix) {
    numStr = numStr.replace(',', '.');
  } else {
    numStr = numStr.replace(/\./g, '').replace(',', '.');
  }

  const base = Number(numStr);
  if (!Number.isFinite(base)) return null;

  const mult =
    suffix === 'K'
      ? 1e3
      : suffix === 'M'
        ? 1e6
        : suffix === 'B'
          ? 1e9
          : suffix === 'T'
            ? 1e12
            : 1;
  return Math.round(base * mult);
}

const INVENTORY_PATTERNS: ReadonlyArray<[NpcItemId, RegExp]> = [
  ['small_potion', /Small\s*Potion[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['great_potion', /Great\s*Potion[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['ultra_potion', /Ultra\s*Potion[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['hyper_potion', /Hyper\s*Potion[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['ultimate_potion', /Ultimate\s*Potion[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['golden_potion', /Golden\s*Potion[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['max_revive', /Max\s*Revive[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['revive', /(?<!Max\s)Revive[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['poke_ball', /Pok[ée]\s*Ball[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['great_ball', /Great\s*Ball[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['super_ball', /Super\s*Ball[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i],
  ['ultra_ball', /Ultra\s*Ball[^\d\n]{0,12}[×x]?\s*([\d.,]+)/i]
];

export function parseGameHudText(rawText: string): Partial<AccountTelemetry> {
  if (!rawText || typeof rawText !== 'string') return {};
  const text = rawText.slice(0, 24_000);
  const out: Partial<AccountTelemetry> = { updatedAt: Date.now() };

  if (/Conta aberta em outro lugar/i.test(text) || /Jogar aqui|Reconectar/i.test(text)) {
    out.disconnected = true;
  } else {
    out.disconnected = false;
  }

  out.inPokemonCenter =
    /Enfermeira Joy|Curar equipe|Centro de Cerulean|Centro Pok[ée]mon/i.test(text) &&
    !/Ir para o Centro Pok[ée]mon/i.test(text);

  const lvlMatch =
    text.match(/Treinador\s*(?:Nv|Lv)\.?\s*([\d.]+)/i) ??
    text.match(/\b(?:Nv|Lv)\.?\s*([\d.]+)/i);
  if (lvlMatch) {
    const parsed = parseCompactNumber(lvlMatch[1]);
    if (parsed !== null && parsed >= 1 && parsed <= 1_000_000) {
      out.trainerLevel = parsed;
    }
  }

  const goldMatch =
    text.match(/(?:Coins|Ouro|Gold)\s*[:=]\s*([\d.,]+\s*[KMBT]?)(?!\/h)/i) ??
    text.match(/🪙\s*([\d.,]+\s*[KMBT]?)(?!\/h)/i);
  if (goldMatch) {
    const parsedGold = parseCompactNumber(goldMatch[1]);
    if (parsedGold !== null && parsedGold >= 0) {
      out.currentGold = parsedGold;
    }
  }

  const inv: InventorySnapshot = {};
  let hasInv = false;
  for (const [itemId, regex] of INVENTORY_PATTERNS) {
    const m = text.match(regex);
    if (m) {
      const qty = parseCompactNumber(m[1]);
      if (qty !== null && qty >= 0 && qty <= 999_999) {
        inv[itemId] = qty;
        hasInv = true;
      }
    }
  }
  if (hasInv) {
    out.inventory = inv;
  }

  // Only match explicit "Hunt: <name>" headers, never "Voltar à hunt ao morrer/reset"
  const huntMatch = text.match(
    /(?:^|\n)\s*Hunt\s*[:\-]\s*([^\n\r(]+?)(?:\s*\((?:Nv|Lv)\.?\s*([\d.]+)\))?(?:\r?\n|$)/i
  );
  if (huntMatch) {
    const candidate = stripHuntLabelSuffix(huntMatch[1].trim());
    if (!isInvalidHuntLabel(candidate)) {
      out.huntName = candidate;
      if (huntMatch[2]) {
        out.huntLevel = parseCompactNumber(huntMatch[2]);
      }
    }
  }

  const xpMatch = text.match(/XP\/h\s*[:=]?\s*([\d.,]+\s*[KMBT]?)/i);
  if (xpMatch) {
    out.xpPerHour = parseCompactNumber(xpMatch[1]);
  }

  const goldPerHourMatch = text.match(/(?:Gold|Ouro|Coins)\/h\s*[:=]?\s*([\d.,]+\s*[KMBT]?)/i);
  if (goldPerHourMatch) {
    out.goldPerHour = parseCompactNumber(goldPerHourMatch[1]);
  }

  const killsMatch = text.match(/(?:Abates|Kills)\/h\s*[:=]?\s*([\d.,]+\s*[KMBT]?)/i);
  if (killsMatch) {
    out.killsPerHour = parseCompactNumber(killsMatch[1]);
  }

  const seasonal = findSeasonalTypeByDayName(text);
  if (seasonal) {
    out.seasonalDayName = seasonal.dayName;
    out.seasonalType = seasonal.type;
  }

  return out;
}
