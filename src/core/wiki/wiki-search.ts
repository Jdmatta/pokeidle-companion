import rawWikiChunks from './wiki-index.json';

export interface WikiChunk {
  id: string;
  part: string;
  chapter: string;
  title: string;
  content: string;
}

export interface WikiSearchHit {
  chunk: WikiChunk;
  score: number;
  citation: string;
}

const STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
  'em', 'no', 'na', 'nos', 'nas', 'por', 'para', 'pra', 'pro', 'com', 'sem', 'sob',
  'sobre', 'entre', 'que', 'qual', 'quais', 'quem', 'onde', 'como', 'quando', 'quanto',
  'quantos', 'quantas', 'porque', 'por', 'se', 'nao', 'sim', 'mas', 'ou', 'e', 'eu',
  'meu', 'minha', 'meus', 'minhas', 'seu', 'sua', 'seus', 'suas', 'ele', 'ela', 'isso',
  'isto', 'esse', 'essa', 'este', 'esta', 'aqui', 'ali', 'la', 'ser', 'esta', 'estao',
  'ter', 'tem', 'tenho', 'fazer', 'faz', 'faco', 'posso', 'pode', 'devo', 'vale',
  'pena', 'funciona', 'funcionar', 'jogo', 'pokeidle', 'pokemon', 'pokemons', 'saber',
  'dica', 'dicas', 'me', 'te', 'ao', 'aos', 'ja', 'mais', 'menos', 'muito', 'muita',
  'muitos', 'tudo', 'todo', 'toda', 'todos', 'todas', 'bem', 'bom', 'boa', 'melhor',
  'pior', 'agora', 'hoje', 'ver', 'usar', 'uso', 'fica', 'ficar', 'vai', 'ir', 'ate'
]);

const SYNONYMS: Record<string, string[]> = {
  ouro: ['coins', 'gold'],
  gold: ['ouro', 'coins'],
  coins: ['ouro', 'gold'],
  gema: ['gemas', 'orbs', 'usdt'],
  gemas: ['gema', 'orbs', 'usdt'],
  shiny: ['brilhante', 'shinys'],
  brilhante: ['shiny', 'shinys'],
  pokebola: ['pokebolas', 'bola', 'bolas', 'captura'],
  pokebolas: ['pokebola', 'bola', 'bolas', 'captura'],
  capturar: ['captura', 'pokebola', 'chance'],
  evoluir: ['evolucao', 'pedra', 'pedras'],
  evolucao: ['evoluir', 'pedra', 'pedras'],
  upar: ['nivel', 'xp', 'hunt', 'treinador'],
  nivel: ['xp', 'curva', 'treinador'],
  morrer: ['desmaiar', 'centro', 'curar', 'revive'],
  desmaiar: ['morrer', 'centro', 'curar'],
  vender: ['mercado', 'npc', 'taxa', 'colecao'],
  mercado: ['comunidade', 'taxa', 'vender', 'gemas'],
  taxa: ['mercado', 'gemas', 'coins'],
  spd: ['speed', 'velocidade', 'recarga', 'cooldown'],
  speed: ['spd', 'velocidade', 'recarga', 'cooldown'],
  velocidade: ['speed', 'spd', 'recarga'],
  inicial: ['starter', 'ao2'],
  starter: ['inicial', 'ao2'],
  boss: ['bosses', 'token', 'deficit', 'penalidade'],
  bosses: ['boss', 'token'],
  chefe: ['boss', 'bosses'],
  atrasados: ['500', '1000', 'boost'],
  live: ['twitch', 'kick', 'pontos', 'streamer'],
  lives: ['twitch', 'kick', 'pontos', 'streamer'],
  ovo: ['ovos', 'chocadeira', 'mystery'],
  ovos: ['ovo', 'chocadeira'],
  casa: ['casas', 'xpshare', 'share'],
  refinar: ['refino', 'pedra', 'pedras'],
  refino: ['refinar', 'pedra', 'pedras'],
  sacrificar: ['sacrificio', 'altar', 'osso'],
  sacrificio: ['sacrificar', 'altar', 'osso'],
  oferendar: ['oferenda', 'roleta', 'pedra'],
  oferenda: ['oferendar', 'roleta', 'pedra'],
  torre: ['eterna', 'andares'],
  ginasio: ['ginasios', 'podio'],
  pvp: ['ranqueado', 'alcance', 'passiva', 'showdown'],
  zmove: ['z', 'move', 'fisico', 'especial', 'tm'],
  aoe: ['tm', 'disco', 'area']
};

export function tokenizePt(raw: string): string[] {
  const norm = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (!norm) return [];
  const rawTokens = norm.split(/\s+/).filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  return rawTokens;
}

interface IndexedDoc {
  chunk: WikiChunk;
  titleTokens: Set<string>;
  chapterTokens: Set<string>;
  tf: Map<string, number>;
  length: number;
}

const WIKI_CHUNKS: WikiChunk[] = rawWikiChunks as WikiChunk[];

let cachedIndex: {
  docs: IndexedDoc[];
  df: Map<string, number>;
  avgDocLen: number;
} | null = null;

function getIndex() {
  if (cachedIndex) return cachedIndex;

  const docs: IndexedDoc[] = [];
  const df = new Map<string, number>();
  let totalLen = 0;

  for (const chunk of WIKI_CHUNKS) {
    const titleToks = tokenizePt(chunk.title);
    const chapterToks = tokenizePt(chunk.chapter);
    const bodyToks = tokenizePt(chunk.content);

    const tf = new Map<string, number>();
    const all = [...titleToks, ...chapterToks, ...bodyToks];
    for (const tok of all) {
      tf.set(tok, (tf.get(tok) ?? 0) + 1);
    }

    for (const uniqueTok of tf.keys()) {
      df.set(uniqueTok, (df.get(uniqueTok) ?? 0) + 1);
    }

    totalLen += all.length;
    docs.push({
      chunk,
      titleTokens: new Set(titleToks),
      chapterTokens: new Set(chapterToks),
      tf,
      length: Math.max(1, all.length)
    });
  }

  cachedIndex = {
    docs,
    df,
    avgDocLen: Math.max(1, totalLen / Math.max(1, docs.length))
  };
  return cachedIndex;
}

export function getWikiChunkCount(): number {
  return WIKI_CHUNKS.length;
}

export function searchWiki(query: string, limit = 4): WikiSearchHit[] {
  const baseTerms = tokenizePt(query);
  if (baseTerms.length === 0) return [];

  // Build weighted query terms (original terms weight 1.0, synonyms weight 0.45)
  const queryWeights = new Map<string, number>();
  for (const term of baseTerms) {
    queryWeights.set(term, Math.max(queryWeights.get(term) ?? 0, 1.0));
    const syns = SYNONYMS[term];
    if (syns) {
      for (const s of syns) {
        if (!queryWeights.has(s)) {
          queryWeights.set(s, 0.45);
        }
      }
    }
  }

  const { docs, df, avgDocLen } = getIndex();
  const N = docs.length;
  const k1 = 1.5;
  const b = 0.75;

  const scored: WikiSearchHit[] = [];

  for (const doc of docs) {
    let score = 0;
    let directHits = 0;

    for (const [term, weight] of queryWeights.entries()) {
      const freq = doc.tf.get(term) ?? 0;
      if (freq === 0) continue;

      const docFreq = df.get(term) ?? 1;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const bm25 = (idf * (freq * (k1 + 1))) / (freq + k1 * (1 - b + (b * doc.length) / avgDocLen));

      let fieldBoost = 1;
      if (doc.titleTokens.has(term)) fieldBoost = 3.2;
      else if (doc.chapterTokens.has(term)) fieldBoost = 2.0;

      score += bm25 * weight * fieldBoost;
      if (weight >= 1.0) directHits += 1;
    }

    if (score > 0.4) {
      // Bonus when multiple distinct user terms match in the same chunk
      if (directHits >= 2) score *= 1 + Math.min(0.6, (directHits - 1) * 0.22);

      const citation =
        doc.chunk.title === doc.chunk.chapter
          ? doc.chunk.chapter
          : `${doc.chunk.chapter} › ${doc.chunk.title}`;

      scored.push({
        chunk: doc.chunk,
        score,
        citation
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export function summarizeWikiExcerpt(content: string, maxChars = 520): string {
  const cleaned = content
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```/g, '').trim())
    .replace(/^>\s?/gm, '')
    .trim();

  if (cleaned.length <= maxChars) return cleaned;

  const paragraphs = cleaned.split(/\n{2,}/);
  let out = '';
  for (const p of paragraphs) {
    if (out && out.length + p.length + 2 > maxChars) break;
    out = out ? `${out}\n\n${p}` : p;
  }
  if (out) return out.length < cleaned.length ? `${out}...` : out;
  return `${cleaned.slice(0, maxChars).trim()}...`;
}
