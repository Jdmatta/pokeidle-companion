# PokeIdle Companion

App desktop Windows **100% local** para jogar, estudar e escalar no **PokeIdle** (`https://pokeidle.io`), seguindo exatamente as fórmulas e regras oficiais da Wiki.

## Documentação completa (`docs/`)

- [Contexto e Índice](./docs/README.md) — visão geral, objetivos, limites e mapa da documentação
- [Passo a Passo de Uso](./docs/PASSO-A-PASSO.md) — guia prático da instalação até Rotas Script, Recuperação/NPC, Coach IA e Twitch/Kick
- [Arquitetura Técnica](./docs/ARQUITETURA.md) — estrutura do código, WebSocket Bridge, motor de rotas, RAG da Wiki e auto-updater silencioso
- [Desenvolvimento e Release](./docs/DESENVOLVIMENTO-E-RELEASE.md) — comandos locais, testes, atualização da Wiki e publicação de novas versões

## Novidades da v2.1.0 — Agente Especialista & Rotas Script Adaptativas

- **Agente Especialista PokeIdle (Wiki + Meta Comunidade + Web):** combina as **378 seções da Wiki oficial**, **8 guias verificados da comunidade (`pokeidle.io`, YouTube BR, blogs e players)** e pesquisa web opcional (`Settings → Agente Especialista`) com cache de 15 min e filtro contra jogos antigos.
- **7 Rotas Script Adaptativas na aba Automação (`Rotas Script`):** geradas dinamicamente usando os **dados reais da sua conta** (nível do treinador, Pokémon ativo/tipos, catálogo real de hunts liberadas via WebSocket, Dia Sazonal, Shield do Novato, VIP, Gold e mortes recentes):
  - **Rush de XP (Subir Nível)** com **auto-escala** automática ao subir de nível;
  - **Farm de Gold (Coins/h)** focado em clear speed e lucro líquido;
  - **Grind de Abates** (one-shot para 150k Ao2 / 300k TM do inicial e Bestiário 25k/50k/100k);
  - **Farm de Pedra** com seletor dos 18 tipos (priorizando 3ª/2ª evolução: 0,5% / 0,35%);
  - **Caça Shiny & Captura (ROI)** (estritamente fora da Outland, priorizando 1ª evolução);
  - **Outland Drops Raros** (liberada Nv 150+ com aviso de XP restante antes disso);
  - **Rotação Inteligente Multi-Etapas** (XP → Gold/Outland → Abates) com espera segura ≥ 15s, pausa automática em Boss/Torre/Safari/Arena Mística/Casa e botão **Aplicar kit NPC** preservando seus tetos de Gold.

## Destaques da v2.0.0 — Workspace Dark Charcoal

- **Sidebar esquerda retrátil (`216px` / `56px`):** navegação rápida entre **Início**, **Atividade & Logs**, **Automação**, **Coach IA**, **Minhas contas (até 4)** com status ao vivo e uso real de RAM por conta, **Twitch**, **Kick** e **Configurações**.
- **Estética Linear / Raycast Dark Charcoal (padrão) + Modo Claro:** paleta escura profunda (`#101013` sidebar, `#151519` canvas, `#1b1b20` cards, acento violeta `#8b5cf6`) com alternância em 1 clique no topo e barra nativa do Windows sincronizada.
- **Telas dedicadas em 2 colunas + Inspetor lateral no jogo (`Ctrl+H`):**
  - **Início:** painel das contas isoladas (`persist:pokeidle-<id>`) com RAM, XP/h, Gold/h, progresso de região e agenda oficial BRT.
  - **Atividade & Logs:** linha do tempo unificada de automação + fichas escaneadas lado a lado com o visualizador persistente de `app.log`.
  - **Automação (Script WS direto):** cura na Enfermeira Joy (`centro.curar`), compra no Market NPC (`shop.buy`) com teto de Gold (`maxGoldToSpend` / `minGoldToKeep`) e retorno automático à hunt (`hunt.select`), além de proteção anti-loop de morte.
  - **Coach IA & Estudos:** chat em altura cheia com todas as **378 seções da Wiki oficial** indexadas localmente (BM25 grátis ou Gemini / OpenAI / Ollama com API key criptografada via DPAPI do Windows) + Laboratório de XP + Captura & ROI + 5 Cadernos Táticos.
  - **Twitch & Kick dedicados:** lista oficial sincronizada do WebSocket do jogo, busca, favoritos, **pontos anotados editáveis** por canal, controle de janela (`Compacta 680×430` / `Normal`) e áudio (`Mudo` / `Com som`), timers de `+15% XP / Captura / Shiny` com alerta em 15 min e planejador de pacotes (`1h / 3h / 5h / 10h`).
- **Rodapé de telemetria real (`26px`):** exibe `CPU %`, `RAM total`, contagem de contas, status `Script WS` e atalho para logs e versão.
- **Proteção na bandeja (System Tray):** clicar no `X` minimiza para a bandeja por padrão (`Ctrl+Q` ou menu da bandeja para sair de verdade).
- **Pokédex Automática & Estudo de Build (no painel lateral `Ctrl+H` durante o jogo):** lê fichas automaticamente sem precisar colar texto e mostra veredito, taxas de Gemas/Coins, Speed IV e Estudo de Build.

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

O próprio `PokeIdle-Companion.exe` verifica novas releases no GitHub automaticamente, valida o hash **SHA-256**, substitui o **mesmo arquivo** com proteção anti-loop e reabre atualizado preservando todas as suas contas e sessões.

## Gerar `.exe` portátil localmente

```powershell
npm run dist
```

Gera `release/PokeIdle-Companion.exe` e `release/PokeIdle-Companion.exe.sha256`. Cada pessoa roda localmente no próprio PC sem servidor central nem compartilhamento de sessão ou credenciais.
