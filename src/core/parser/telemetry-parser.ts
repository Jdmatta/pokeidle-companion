import { AccountTelemetry } from '../types';
import { findSeasonalTypeByDayName } from '../wiki/types';

function parseCompactNumber(raw: string): number | null {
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

export function parseGameHudText(rawText: string): Partial<AccountTelemetry> {
  if (!rawText || typeof rawText !== 'string') return {};
  const text = rawText.slice(0, 20_000);
  const out: Partial<AccountTelemetry> = { updatedAt: Date.now() };

  if (/Conta aberta em outro lugar/i.test(text)) {
    out.disconnected = true;
  } else if (/Jogar aqui|Reconectar/i.test(text)) {
    out.disconnected = true;
  } else {
    out.disconnected = false;
  }

  out.inPokemonCenter =
    /Enfermeira Joy|Curar equipe|Centro Pok[ée]mon/i.test(text) &&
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

  const huntMatch = text.match(/Hunt\s*[:\-]?\s*([^\n\r(]+?)(?:\s*\((?:Nv|Lv)\.?\s*([\d.]+)\))?(?:\r?\n|$)/i);
  if (huntMatch) {
    out.huntName = huntMatch[1].trim();
    if (huntMatch[2]) {
      out.huntLevel = parseCompactNumber(huntMatch[2]);
    }
  }

  const xpMatch = text.match(/XP\/h\s*[:=]?\s*([\d.,]+\s*[KMBT]?)/i);
  if (xpMatch) {
    out.xpPerHour = parseCompactNumber(xpMatch[1]);
  }

  const goldMatch = text.match(/(?:Gold|Ouro|Coins)\/h\s*[:=]?\s*([\d.,]+\s*[KMBT]?)/i);
  if (goldMatch) {
    out.goldPerHour = parseCompactNumber(goldMatch[1]);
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
