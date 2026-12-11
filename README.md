# PokeIdle Companion

App desktop Windows **100% local** para jogar, estudar e escalar no **PokeIdle** (`https://pokeidle.io`), seguindo exatamente as fórmulas e regras oficiais da Wiki.

## Recursos principais

- **Multi-contas isoladas (até 4):** sessões independentes (`persist:pokeidle-<id>`) em segundo plano sem congelamento, respeitando o teto de 4 contas do grupo de vínculo da Wiki.
- **Proteção na bandeja (System Tray):** clicar no `X` minimiza para a bandeja por padrão para nunca fechar sua hunt sem querer (`Ctrl+Q` ou menu da bandeja para sair de verdade).
- **Modo Claro & Modo Escuro/Noturno:** estética minimalista inspirada em galeria (`adamperlis.com`) + hardware Pokémon (`PokeOrb`), com alternância em 1 clique no topo (Sol/Lua) e barra nativa sincronizada no Windows.
- **Automação via Script WebSocket Direto (`Auto`):**
  - Lê exatamente o estado do servidor (`gold`, `level`, `huntSlug`, estoque de poções/revives/bolas e lista completa de hunts) direto do WebSocket autenticado da sua sessão — sem precisar abrir janelas nem depender de cliques frágeis.
  - Ao morrer na hunt, envia `centro.curar` (Enfermeira Joy) → `shop.buy` (Market NPC) → `hunt.select` (slug exato da hunt onde você estava), com botão extra **"Comprar itens agora (Script)"** para repor estoque sem sair da hunt.
  - **Proteção estrita de Gold:** respeita **Gold máximo para gastar por ciclo** (`maxGoldToSpend`) e **Gold mínimo para manter na bolsa** (`minGoldToKeep`), com simulador ao vivo e espaçamento seguro entre comandos (≥ 1,35s).
  - **Anti-loop de morte:** pausa a automação se morrer mais de X vezes em 5 minutos para evitar perda em cascata de 10% de XP.
- **Coach Ao Vivo, Chat com Agente IA & Estudos (`Coach` → `Ao vivo` | `Chat IA` | `Estudos`):**
  - **Chat com Agente Coach embutido:** tire dúvidas em tempo real lendo o estado ao vivo da sua conta + **todas as 378 seções da Wiki oficial** (RAG local gratuito e instantâneo sem precisar de API Key, ou conecte **Gemini**, **OpenAI** ou **Ollama local** com chave criptografada via DPAPI do Windows).
  - Ação principal em tempo real + próximo marco cúbico de região + 2 dicas concisas.
  - **Laboratório de Multiplicador de XP** (VIP, XP Boost, Guild, Twitch, Kick, Sacrifício, Atrasados).
  - **Estudo de Captura & ROI por Pokébola** (fórmula exata da Wiki por estágio evolutivo + boosts, mostrando chance %, média de arremessos e custo médio em Gold).
  - **5 Cadernos Táticos** (Progressão, Combate, Economia, Endgame PvE e PvP/Ginásio).
- **Pokédex Automática & Estudo de Build (`Poké`):**
  - Escaneia automaticamente qualquer ficha aberta no jogo (Equipe, Depot, Coleção ou Mercado) sem precisar colar texto.
  - Exibe veredito prático, taxas reais de Gemas/Coins, desconto de IV de Speed e **Estudo de Build** (Alcance PvP, Z-Move Físico vs Especial, Investida física e ROI de Refino).
- **Lives (Twitch & Kick) em tempo real (`Lives`):**
  - Sincroniza `e.twitch` e `e.kick` direto do servidor: mostra contas vinculadas, timers regressivos de `+15% XP`, `+15% Captura` e `+15% Shiny`, alerta no Windows quando faltarem ≤ 15 min, radar de streamers oficiais ao vivo com pontos ativos, janela de live isolada por conta (mantendo logins separados) e planejador de pontos/pacotes (1h / 3h / 5h / 10h).
- **Tipos & Relógios BRT:** matriz 18×18 amplificada da hunt (`×2,5`, `×5,5`, `×0,333`, `×0,167`, `×0`), Dia Sazonal, Shield do Novato e contagens regressivas oficiais BRT.

## Rodando localmente

```powershell
npm install
npm run dev
```

## Testes, Typecheck e Build

```powershell
npm test
npm run typecheck
npm run build
npx electron . --smoke-test
```

## Download direto (atualização automática no mesmo arquivo)

Baixe **uma única vez** o executável portátil de nome fixo:
- https://github.com/Jdmatta/pokeidle-companion/releases/latest/download/PokeIdle-Companion.exe

A partir da **v1.1.0**, o próprio `PokeIdle-Companion.exe` verifica novas releases no GitHub automaticamente, valida o hash **SHA-256**, substitui o **mesmo arquivo** com rollback de segurança e reabre atualizado preservando todas as suas contas e sessões.

## Gerar `.exe` portátil localmente

```powershell
npm run dist
```

Gera `release/PokeIdle-Companion.exe` e `release/PokeIdle-Companion.exe.sha256`. Cada pessoa roda localmente no próprio PC sem servidor central nem compartilhamento de sessão ou credenciais.
