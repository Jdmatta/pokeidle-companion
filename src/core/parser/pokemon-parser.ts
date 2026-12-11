import { ParsedPokemonSheet, PokemonType, PotencyTier, StatBlock } from '../types';

const MAX_MODAL_TEXT_LENGTH = 50_000;

const TYPE_ALIASES: ReadonlyArray<[RegExp, PokemonType]> = [
  [/\b(?:NORMAL)\b/i, 'NORMAL'],
  [/\b(?:FIRE|FOGO)\b/i, 'FIRE'],
  [/\b(?:WATER|AGUA|ÁGUA)\b/i, 'WATER'],
  [/\b(?:GRASS|PLANTA|GRAMA)\b/i, 'GRASS'],
  [/\b(?:ELECTRIC|ELETRICO|ELÉTRICO)\b/i, 'ELECTRIC'],
  [/\b(?:ICE|GELO)\b/i, 'ICE'],
  [/\b(?:FIGHTING|LUTADOR)\b/i, 'FIGHTING'],
  [/\b(?:POISON|VENENO)\b/i, 'POISON'],
  [/\b(?:GROUND|TERRA)\b/i, 'GROUND'],
  [/\b(?:FLYING|VOADOR)\b/i, 'FLYING'],
  [/\b(?:PSYCHIC|PSIQUICO|PSÍQUICO)\b/i, 'PSYCHIC'],
  [/\b(?:BUG|INSETO)\b/i, 'BUG'],
  [/\b(?:ROCK|PEDRA)\b/i, 'ROCK'],
  [/\b(?:GHOST|FANTASMA)\b/i, 'GHOST'],
  [/\b(?:DRAGON|DRAGAO|DRAGÃO)\b/i, 'DRAGON'],
  [/\b(?:DARK|SOMBRIO|NOTURNO)\b/i, 'DARK'],
  [/\b(?:STEEL|ACO|AÇO|METAL)\b/i, 'STEEL'],
  [/\b(?:FAIRY|FADA)\b/i, 'FAIRY']
];

function parseLocalizedNumber(raw: string): number {
  const cleaned = raw.replace(/\./g, '').replace(',', '.').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

function parseDecimalNumber(raw: string): number {
  const cleaned = raw.replace(',', '.').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

function extractTypes(text: string): PokemonType[] {
  const found: PokemonType[] = [];
  for (const [regex, typeId] of TYPE_ALIASES) {
    if (regex.test(text) && !found.includes(typeId)) {
      found.push(typeId);
    }
  }
  return found.slice(0, 2);
}

function extractIvs(text: string): { ivs: StatBlock; ivTotal: number } {
  const ivs: StatBlock = {};
  const hp = text.match(/\bHP\s*[:=]?\s*(\d{1,2})\b/i);
  const atk = text.match(/\bATK\s*[:=]?\s*(\d{1,2})\b/i);
  const def = text.match(/\bDEF\s*[:=]?\s*(\d{1,2})\b/i);
  const spAtk = text.match(/\bSP\.?\s*ATK\s*[:=]?\s*(\d{1,2})\b/i);
  const spDef = text.match(/\bSP\.?\s*DEF\s*[:=]?\s*(\d{1,2})\b/i);
  const speed = text.match(/\b(?:SPD|SPEED)\s*[:=]?\s*(\d{1,2})\b/i);

  if (hp) ivs.hp = Number(hp[1]);
  if (atk) ivs.atk = Number(atk[1]);
  if (def) ivs.def = Number(def[1]);
  if (spAtk) ivs.spAtk = Number(spAtk[1]);
  if (spDef) ivs.spDef = Number(spDef[1]);
  if (speed) ivs.speed = Number(speed[1]);

  const totalMatch =
    text.match(/\bIV\s*(?:Total)?\s*[:=]?\s*(\d{1,3})\s*\/\s*192/i) ??
    text.match(/Total\s*[:=]?\s*(\d{1,3})/i) ??
    text.match(/\bIV\s*[:=]\s*(\d{1,3})\b/i);

  const sumFromStats =
    (ivs.hp ?? 0) +
    (ivs.atk ?? 0) +
    (ivs.def ?? 0) +
    (ivs.spAtk ?? 0) +
    (ivs.spDef ?? 0) +
    (ivs.speed ?? 0);

  let ivTotal = 0;
  if (totalMatch) {
    ivTotal = Math.min(192, Math.max(0, Number(totalMatch[1])));
  } else if (sumFromStats > 0) {
    ivTotal = Math.min(192, sumFromStats);
  }

  return { ivs, ivTotal };
}

function extractSpecies(lines: string[], fullText: string): string | null {
  const explicit = fullText.match(/(?:Esp[ée]cie|Species)\s*[:=]\s*([^\n\r(]+)/i);
  if (explicit) {
    return explicit[1].replace(/[✨★]/g, '').trim();
  }

  for (const line of lines.slice(0, 6)) {
    const clean = line.replace(/[✨★]/g, '').trim();
    if (!clean || clean.length < 2 || clean.length > 42) continue;
    if (/^(?:nv|lv|nível|level|p[1-5]|potência|qualidade|iv\b|nota|n=|hp\b|atk\b|z-move|tm\b)/i.test(clean)) {
      continue;
    }
    if (/^(?:NORMAL|FIRE|WATER|GRASS|ELECTRIC|ICE|FIGHTING|POISON|GROUND|FLYING|PSYCHIC|BUG|ROCK|GHOST|DRAGON|DARK|STEEL|FAIRY|FOGO|ÁGUA|AGUA|PLANTA|ELÉTRICO|ELETRICO|GELO|LUTADOR|VENENO|TERRA|VOADOR|PSÍQUICO|PSIQUICO|INSETO|PEDRA|FANTASMA|DRAGÃO|DRAGAO|SOMBRIO|AÇO|ACO|FADA|·|\/|\s)+$/i.test(clean)) {
      continue;
    }
    if (/^\d/.test(clean)) continue;
    return clean;
  }

  return null;
}

export function parsePokemonModalText(rawText: string): ParsedPokemonSheet | null {
  if (!rawText || typeof rawText !== 'string') return null;
  if (rawText.length > MAX_MODAL_TEXT_LENGTH) return null;

  const trimmed = rawText.trim();
  if (trimmed.length < 15) return null;

  const hasPotency = /\bP([1-5])\b|Pot[êe]ncia\s*[:=]?\s*(?:P?([1-5])|(I{1,3}|IV|V))\b/i.test(trimmed);
  const hasQuality = /Qualidade\s*[:=]?\s*\d+[,.]\d+|\bQ\s*[:=]?\s*\d+[,.]\d+/i.test(trimmed);
  const hasIv = /\bIVs?\b|\/\s*192\b/i.test(trimmed);
  const hasNote = /\bNota\b|\bN\s*=\s*\d|\bINESTIM[ÁA]VEL\b|\bGLITCH\b/i.test(trimmed);
  const hasLevel = /\b(?:Nv|Lv|N[íi]vel|Level)\.?\s*[:=]?\s*[\d.,]+/i.test(trimmed);

  const markerCount = [hasPotency, hasQuality, hasIv, hasNote, hasLevel].filter(Boolean).length;
  if (markerCount < 2) return null;

  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const species = extractSpecies(lines, trimmed);
  if (!species) return null;

  const lvlMatch = trimmed.match(/\b(?:Nv|Lv|N[íi]vel|Level)\.?\s*[:=]?\s*([\d.]+)/i);
  const level = lvlMatch ? Math.max(1, Math.round(parseLocalizedNumber(lvlMatch[1]))) : 1;

  let potency: PotencyTier = 1;
  const potDigit = trimmed.match(/\bP([1-5])\b|Pot[êe]ncia\s*[:=]?\s*P?([1-5])\b/i);
  if (potDigit) {
    potency = Number(potDigit[1] ?? potDigit[2]) as PotencyTier;
  }

  const qualMatch = trimmed.match(/(?:Qualidade|Quality|\bQ)\s*[:=]?\s*(\d+[,.]\d+)/i);
  const quality = qualMatch ? parseDecimalNumber(qualMatch[1]) : 1.0;

  const { ivs, ivTotal } = extractIvs(trimmed);

  const isLegendary = /\bINESTIM[ÁA]VEL\b|\bGLITCH\b|B[ôo]nus de (?:lend[áa]rio|m[íi]tico)/i.test(trimmed);
  const noteMatch = trimmed.match(/(?:Nota\s*(?:N=)?|N\s*=)\s*(\d+[,.]\d+)/i);
  const note = isLegendary ? null : noteMatch ? parseDecimalNumber(noteMatch[1]) : null;
  const noteLabel = isLegendary ? 'INESTIMÁVEL' : undefined;

  const isShiny = /✨|\bShiny\b/i.test(trimmed);
  const types = extractTypes(trimmed);

  const zMatch = trimmed.match(/\b([EF])\s*:\s*(NORMAL|FIRE|WATER|GRASS|ELECTRIC|ICE|FIGHTING|POISON|GROUND|FLYING|PSYCHIC|BUG|ROCK|GHOST|DRAGON|DARK|STEEL|FAIRY)\b/i);
  const zMove = zMatch
    ? {
        category: zMatch[1].toUpperCase() as 'F' | 'E',
        type: zMatch[2].toUpperCase() as PokemonType
      }
    : null;

  const hasAoE = /\bTM\s*AoE\b|\bAoE\s*11[×x]11\b|\bAoE\b/i.test(trimmed);
  const hasAo2 = /\bAo2\b/i.test(trimmed);
  const isStarter = Math.abs(quality - 1.6) < 0.005 && ivTotal === 162;

  const refinoMatch = trimmed.match(/\+(\d+)\s*(?:Refino)?/);
  const refinoTotal = refinoMatch ? Number(refinoMatch[1]) : undefined;

  return {
    species,
    level,
    types,
    potency,
    quality: Number.isFinite(quality) ? quality : 1.0,
    ivTotal,
    ivs,
    refinoTotal,
    note: note !== null && Number.isFinite(note) ? note : null,
    noteLabel,
    isShiny,
    isLegendary,
    isStarter,
    zMove,
    hasAoE,
    hasAo2,
    source: 'dom',
    detectedAt: Date.now()
  };
}
