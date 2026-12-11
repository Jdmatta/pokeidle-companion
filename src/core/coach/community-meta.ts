export interface CommunityMetaGuide {
  id: string;
  title: string;
  category: 'progression' | 'gold' | 'outland' | 'shiny' | 'stones' | 'kills' | 'multipliers';
  sourceLabel: string;
  minLevel: number;
  maxLevel: number | null;
  keywords: string[];
  summary: string;
  tactics: string[];
  avoid: string[];
}

/**
 * Verified PokeIdle (`pokeidle.io`) community meta playbooks synthesized from Brazilian
 * YouTube guides, PokeIdle Blog BR (`pokeidle.blog.br`), PokeIdle Guide (`pokeidleguide.io`),
 * and veteran player routes — cross-checked 100% against the official 378-section Wiki so no
 * mechanics from unrelated games (e.g. Prestige) ever leak into recommendations.
 */
export const COMMUNITY_META_GUIDES: ReadonlyArray<CommunityMetaGuide> = [
  {
    id: 'early-xp-rush',
    title: 'Meta Early Game & Rush de Nível (Kanto Nv 1–149)',
    category: 'progression',
    sourceLabel: 'Comunidade PokeIdle (YouTube BR + pokeidle.blog.br + Wiki)',
    minLevel: 1,
    maxLevel: 149,
    keywords: [
      'inicio',
      'iniciante',
      'comeco',
      'kanto',
      'upar',
      'rush',
      'xp',
      'nivel',
      'inicial',
      'charmander',
      'squirtle',
      'bulbasaur',
      'novato',
      'shield'
    ],
    summary:
      'No início em Kanto, velocidade de abate (1–2 hits) sem morrer rende muito mais XP/h do que forçar hunts no limite e perder 10% do XP do nível.',
    tactics: [
      'Explore a vantagem amplificada da hunt (×2,5 ou ×5,5): Charmander brilha em BUG/GRASS (Caterpie, Metapod, Oddish, Bellsprout, Weepinbell); Squirtle em ROCK/GROUND/FIRE (Geodude, Diglett, Rhyhorn, Onix, Vulpix); Bulbasaur em WATER/ROCK/GROUND (Geodude, Diglett, Poliwag, Staryu).',
      'Aproveite o Shield do Novato (enquanto abaixo da mediana do servidor) para escalar rápido, mas pare antes de morrer: cada wipe sem Boost dos Atrasados tira 10% do XP atual.',
      'Mantenha sempre 5 Pokémon na equipe (mesmo fracos) para o bônus gratuito de +5% XP Share nos reservas, e evolua o inicial assim que atingir nível + pedra.',
      'Configure Auto-Recuperação com Small/Great Potion e proteção anti-loop (3 mortes em 5 min) antes de deixar AFK.'
    ],
    avoid: [
      'Não trocar o inicial achando que existe roll melhor: todo inicial nasce fixo com qualidade 1,6 e IV 27 em tudo.',
      'Não caçar em hunts onde os selvagens têm vantagem elemental ou Dia Sazonal ×2 contra seu ativo.'
    ]
  },
  {
    id: 'gold-clear-speed',
    title: 'Meta de Farm de Gold & Lucro Líquido (Coins/h)',
    category: 'gold',
    sourceLabel: 'Comunidade PokeIdle (pokeidle.blog.br + YouTube BR + Wiki)',
    minLevel: 1,
    maxLevel: null,
    keywords: [
      'gold',
      'ouro',
      'coins',
      'dinheiro',
      'lucro',
      'farm',
      'farmar',
      'pocao',
      'gasto',
      'vender',
      'npc',
      'depot'
    ],
    summary:
      'O ouro por abate escala com o nível do selvagem, mas o lucro real por hora depende de clear speed rápido com gasto mínimo de poções.',
    tactics: [
      'Escolha a hunt mais alta onde seu ativo ainda derrota ondas rapidamente (1–2 golpes) usando vantagem elemental (×2,5 / ×5,5) — sem drenar seu lucro em poções.',
      'Use o Hunt Analyser e a telemetria de Gold/h para comparar duas áreas próximas; muitas vezes descer 10–25% no nível da hunt dobra o lucro líquido por zerar o gasto de cura.',
      'Em níveis altos, prefira Golden Potion (cura 50% do HP máximo) em vez de poções fixas, e trave sempre um piso de Gold na bolsa (`minGoldToKeep`) na automação.',
      'Venda capturas comuns excedentes do Depot ao NPC (protegendo Shiny, P5, Lendários e nota 3,5+ na Auto Coleção).'
    ],
    avoid: [
      'Não deixar Auto-Compra sem limite de gasto (`maxGoldToSpend`) em hunts difíceis: o gasto em poção supera o ouro dropado.'
    ]
  },
  {
    id: 'outland-drops-meta',
    title: 'Meta Mid-Game: Outland (Nv 150+) & Drops Raros de Mercado',
    category: 'outland',
    sourceLabel: 'Comunidade PokeIdle (YouTube BR + pokeidle.blog.br + Wiki)',
    minLevel: 150,
    maxLevel: null,
    keywords: [
      'outland',
      'drops',
      'raros',
      'boss token',
      'fragmento',
      'bicicleta',
      'chave',
      'osso',
      'sacrificio',
      'shiny stone',
      'mercado',
      '150',
      'johto'
    ],
    summary:
      'A Outland abre no Nv 150 e é a única fonte dos 5 drops raros de mercado (Boss Token, Frag. Chave, Frag. Shiny Stone, Frag. Bicicleta e Osso do Sacrifício).',
    tactics: [
      'Priorize o degrau mais alto da Outland que seu time limpa de forma estável: degraus maiores multiplicam as chances de drops raros em até ×20.',
      'Use a Outland quando o foco for economia de mercado (vender fragmentos/tokens ou fabricar Bicicleta / Shiny Stone) e combine com Loot Boost.',
      'No Nv 200 abre Johto (hunts de 30 em 30 até Nv 470): alterne entre Johto para empurrar XP até Hoenn (Nv 500) e Outland para financiar a conta.',
      'Lembre: Ao2 do inicial (150k abates) NÃO vale na Outland — lá apenas o disco de TM AoE funciona.'
    ],
    avoid: [
      'Nunca farme Outland procurando Shiny selvagem: variantes de Outland NUNCA nascem Shiny e NUNCA evoluem.'
    ]
  },
  {
    id: 'shiny-catch-roi',
    title: 'Meta de Caça Shiny, Captura & Economia de Bolas',
    category: 'shiny',
    sourceLabel: 'Comunidade PokeIdle (pokeidleguide.io + YouTube BR + Wiki)',
    minLevel: 10,
    maxLevel: null,
    keywords: [
      'shiny',
      'captura',
      'capturar',
      'pokebola',
      'ultra ball',
      'great ball',
      'super ball',
      'beast ball',
      'roi',
      'wishlist',
      'mercado'
    ],
    summary:
      'A chance de shiny é 1/24.000 (1/12.000 com Shiny Boost) sorteada no arremesso da bola em hunts normais — então mais corpos/hora = mais rolagens de shiny.',
    tactics: [
      'Cace SEMPRE fora da Outland em hunts normais de 1ª evolução (maior taxa base de captura) onde seu ativo mata muito rápido.',
      'Empilhe multiplicadores de captura/shiny antes de sessões longas: Capture/Shiny Boost (×2) × Twitch (+15%) × Kick (+15%) × Prey 5★ (+10%).',
      'Acompanhe quais shinys têm mais liquidez no Mercado; nunca venda shiny ruim ao NPC antes de checar o Sacrifício Shiny (1 shiny = 1 Fragmento de Ovo Shiny).',
      'Pokémon comuns com nota 3,5+ sem comprador no Mercado devem ir para o Sacrifício (junte 1.000 pts → Nv 5 = 14 dias de +20% XP).'
    ],
    avoid: [
      'Não usar apenas Poké Ball fraca se o foco é não perder um Shiny no arremesso — o brilho rola na hora que a bola bate.'
    ]
  },
  {
    id: 'stone-refino-farm',
    title: 'Meta de Pedras de Evolução & Refino (+N)',
    category: 'stones',
    sourceLabel: 'Comunidade PokeIdle (YouTube BR + Wiki Oficial)',
    minLevel: 10,
    maxLevel: null,
    keywords: [
      'pedra',
      'stone',
      'evoluir',
      'evolucao',
      'refino',
      'refinar',
      'oferenda',
      'fire stone',
      'water stone',
      'leaf stone',
      'ancient stone',
      'darkness stone'
    ],
    summary:
      'Selvagens só dropam a pedra dos próprios tipos, com chance escalando pelo estágio: 0,2% (1ª), 0,35% (2ª) e 0,5% (3ª / forma final).',
    tactics: [
      'Para farmar uma pedra específica (evolução ou refino +N), escolha a hunt liberada de estágio final (0,5%) ou 2ª evolução (0,35%) daquele tipo onde você tem vantagem elemental.',
      'Combine o drop direto com a Oferenda na Mochila: coloque 5 Pokémon do Depot do tipo desejado na roleta para garantir 100% de pedra daquele tipo.',
      'No Refino, lembre que o custo é cúbico por stat (500 × N³) e SPD não refina — foque +N primeiro no stat ofensivo principal (ATK ou SP.ATK) e HP do seu carry definitivo.'
    ],
    avoid: [
      'Não gastar pedras refinando Pokémon temporários de qualidade baixa ou P1 antes de fechar seu carry principal.'
    ]
  },
  {
    id: 'kills-starter-bestiary',
    title: 'Meta de Grind de Abates (Ao2 150k, TM 300k & Bestiário)',
    category: 'kills',
    sourceLabel: 'Comunidade PokeIdle (YouTube BR + Wiki Oficial)',
    minLevel: 15,
    maxLevel: null,
    keywords: [
      'abates',
      'kills',
      'ao2',
      '150000',
      '300000',
      'tm',
      'bestiario',
      '25000',
      '50000',
      '100000',
      'grind',
      'oneshot'
    ],
    summary:
      'Habilidades do Inicial (150k Ao2 / 300k TM) e Bestiário (25k / 50k / 100k) contam abates puros — descer para hunts de one-shot acelera drasticamente a conta.',
    tactics: [
      'Para farmar abates/hora máximos, desça para uma hunt de nível baixo/médio onde seu inicial derruba cada selvagem em 1 golpe (zero tempo perdido curando ou morrendo).',
      'Escolha espécies que compartilhem tipagens comuns das suas próximas hunts de progressão: cada espécie em 25k (+0,05%), 50k (+0,15%) e 100k (+0,50%) soma dano permanente no Bestiário contra aquela tipagem.',
      'Espécies de 2 tipos (ex.: Grass/Poison ou Rock/Ground) contam abates para AMBAS as tipagens do Bestiário ao mesmo tempo!'
    ],
    avoid: [
      'Não tentar rushar 150k abates em hunts demoradas onde o bicho leva 6+ hits para cair.'
    ]
  },
  {
    id: 'xp-multipliers-routine',
    title: 'Empilhamento de Multiplicadores, Dia Sazonal & Rotina BRT',
    category: 'multipliers',
    sourceLabel: 'Comunidade PokeIdle (pokeidle.blog.br + Wiki Oficial)',
    minLevel: 1,
    maxLevel: null,
    keywords: [
      'multiplicador',
      'vip',
      'twitch',
      'kick',
      'guild',
      'sazonal',
      'prey',
      'atrasados',
      'torre',
      'boss',
      'raid',
      'rotina',
      '18h',
      '00h'
    ],
    summary:
      'Todos os bônus de XP se multiplicam entre si (nunca somam). Alinhar VIP + Twitch + Kick + Sacrifício + Dia Sazonal transforma o ritmo de evolução.',
    tactics: [
      'Sempre empilhe bônus gratuitos de live: Twitch (+15% = 300 pts) × Kick (+15% = 200 pts) dão ×1,3225 juntos por cima do VIP (×1,5) = ×1,98× total sem gastar diamantes extras.',
      'Às 18:00 BRT muda o Dia Sazonal (×2 de força para o tipo do dia) e as 2 cartelas grátis do Prey: ajuste sua rota para aproveitar o tipo buffado ou fugir de hunts onde o selvagem ganhou ×2.',
      'Às 00:00 BRT reseta Torre Eterna (100 andares, 1 entrada/dia) e Passe de 30 dias — faça sua corrida diária antes de voltar para a rota AFK.',
      'Abaixo do Nv 3.000, o Boost dos Atrasados (×500 até Nv 3.000 e ×10 até o 1.000º do ranking) também impede perder XP ao morrer.'
    ],
    avoid: [
      'Não esquecer de pausar ou trocar de hunt quando o Dia Sazonal virar às 18h para um tipo que dá dano ×2 no seu Pokémon ativo.'
    ]
  },
  {
    id: 'endgame-regions-scale',
    title: 'Meta Endgame: Hoenn (500) → Unova (5.000) → Paldea (75.000)',
    category: 'progression',
    sourceLabel: 'Comunidade PokeIdle (pokeidle.blog.br + Wiki Oficial)',
    minLevel: 500,
    maxLevel: null,
    keywords: [
      'endgame',
      'hoenn',
      'sinnoh',
      'unova',
      'kalos',
      'alola',
      'galar',
      'paldea',
      '500',
      '1000',
      '5000',
      'ovo shiny',
      'mega',
      'lendario'
    ],
    summary:
      'A partir de Hoenn a curva cúbica fica pesada: o segredo do endgame é alternar sessões de XP empilhado com ciclos de Outland/Unova e Refino no carry principal.',
    tactics: [
      'Marcos principais de mapa: Hoenn (500), Sinnoh (1.000), Unova (5.000 — libera drop de Fragmento de Ovo Shiny), Kalos (10.000), Alola (25.000), Galar (40.000), Paldea (75.000+).',
      'Use Rotação Inteligente combinando XP Rush em hunts de vantagem elemental com blocos de Outland alta para financiar boosts, Mega Stones e Mystic Tickets.',
      'Priorize subir o carry definitivo (P4/P5, Shiny ou Lendário ×4) com Z-Move alinhado ao maior stat ofensivo (Físico vs Especial) e TM AoE para limpar ondas na Outland.'
    ],
    avoid: [
      'Não desperdiçar Sacrifício no Nível 1 (16h/100 pts): segure sempre até 1.000 pts (Nível 5 = 14 dias = 33,6h/100 pts).'
    ]
  }
];

function normalize(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function searchCommunityMeta(
  query: string,
  trainerLevel: number,
  topK = 2
): CommunityMetaGuide[] {
  const norm = normalize(query);
  const tokens = norm.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);

  const scored = COMMUNITY_META_GUIDES.map((guide) => {
    let score = 0;
    const hay = normalize(`${guide.title} ${guide.summary} ${guide.tactics.join(' ')}`);

    for (const kw of guide.keywords) {
      if (norm.includes(kw)) score += 6;
    }
    for (const tok of tokens) {
      if (guide.keywords.some((k) => k.includes(tok))) score += 3;
      if (hay.includes(tok)) score += 1.5;
    }

    // Slight boost for guides matching the player's current level bracket
    const inBracket =
      trainerLevel >= guide.minLevel &&
      (guide.maxLevel === null || trainerLevel <= guide.maxLevel);
    if (inBracket && score > 0) score += 2.5;

    return { guide, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, topK).map((s) => s.guide);
}
