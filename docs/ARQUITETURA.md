# Arquitetura Técnica — PokeIdle Companion

Este documento descreve a organização do código, as fronteiras de segurança e o fluxo de dados interno da aplicação (`v2.1.0`).

---

## 1. Stack e Estrutura de Pastas

- **Runtime Desktop:** Electron `35` (`WebContentsView` + `BrowserWindow` + `Tray` + `safeStorage`)
- **Frontend (Shell):** React `19` + TypeScript `5.7` + Tailwind CSS `4` + Vite `6` + Lucide Icons
- **Bundler Main/Preload:** `esbuild` (`scripts/build-electron.mjs`)
- **Empacotamento Windows:** `electron-builder` (`target: portable`, nome fixo `PokeIdle-Companion.exe`)
- **Testes:** Vitest `3` (`tests/*.test.ts`)

```text
pokeidle-companion/
├── docs/                          # Documentação (contexto, passo a passo, arquitetura, release)
├── design-system/                 # MASTER.md (tokens Linear Dark Charcoal + Light Mode)
├── scripts/
│   ├── build-electron.mjs         # Build esbuild do main e dos 2 preloads (.cjs)
│   ├── generate-checksum.mjs      # Gera release/PokeIdle-Companion.exe.sha256
│   └── build-wiki-index.mjs       # Gera src/core/wiki/wiki-index.json a partir da Wiki .txt
├── src/
│   ├── core/                      # LÓGICA PURA (ZERO imports de 'electron'!)
│   │   ├── types.ts               # Contratos TypeScript compartilhados entre main/preload/renderer
│   │   ├── logger.ts              # Logger rotativo em disco (%APPDATA%/.../logs/app.log)
│   │   ├── automation/
│   │   │   ├── protocol-mapper.ts # Mapeia welcome/estado do WS (gold, hunts, itens, ativo, lives)
│   │   │   ├── restock-planner.ts # Planejador de compras NPC com maxGoldToSpend / minGoldToKeep
│   │   │   ├── recovery-machine.ts# Máquina de estados de morte, cooldown e trava anti-loop
│   │   │   ├── route-planner.ts   # Motor das 7 Rotas Script adaptativas por conta
│   │   │   └── route-runner.ts    # Máquina de estados de execução/auto-escala/pausa de rotas
│   │   ├── coach/
│   │   │   ├── community-meta.ts  # 8 guias verificados da comunidade pokeidle.io
│   │   │   └── agent-engine.ts    # Contexto ao vivo + RAG Wiki + Meta + Web + Prompt LLM
│   │   ├── parser/
│   │   │   ├── pokemon-parser.ts  # Parser automático de fichas Pokémon abertas no jogo
│   │   │   └── telemetry-parser.ts# Parser auxiliar de números compactos e HUD
│   │   ├── updater/
│   │   │   ├── version.ts         # Semver, allowlist de hosts GitHub e seleção de assets
│   │   │   └── verify.ts          # Verificação PE MZ + SHA-256, anti-loop e IN_PLACE_SWAP_VBS
│   │   └── wiki/
│   │       ├── wiki-index.json    # Índice estruturado com todas as 378 seções da Wiki oficial
│   │       ├── wiki-search.ts     # Motor de busca BM25 local sobre wiki-index.json
│   │       ├── hunt-meta.ts       # Metadados de espécies/hunts (tipos, estágio, região, Outland)
│   │       ├── types.ts           # Matriz 18×18 amplificada, Dia Sazonal e Shield do Novato
│   │       ├── xp.ts              # Curva cúbica de XP, regiões e multiplicadores compostos
│   │       ├── pokemon.ts         # Veredito de Pokémon, taxas de Mercado, Sacrifício e Speed IV
│   │       ├── capture.ts         # Tabela de captura e ROI por Pokébola e estágio
│   │       ├── lives.ts           # Regras de Twitch/Kick, pacotes de pontos e alertas 15m
│   │       ├── study-guide.ts     # 5 cadernos táticos + Estudo de Build (Z-Move/PvP/Refino)
│   │       ├── coach.ts           # Motor do Coach Ao Vivo (ação principal + marco + dicas)
│   │       └── timers.ts          # Relógios oficiais em horário de Brasília (BRT)
│   ├── main/                      # PROCESSO PRINCIPAL ELECTRON
│   │   ├── index.ts               # Bootstrap, single-instance lock, Tray, atalhos e updater
│   │   ├── store.ts               # Persistência atômica com sanitização e backup de corrupção
│   │   ├── window-manager.ts      # Layout shell + WebContentsView isolados + timers + IPC
│   │   ├── auto-updater.ts        # Download GitHub, SHA-256 e spawn silencioso wscript.exe
│   │   ├── coach-agent.ts         # Orquestrador do Agente Especialista (Local/Gemini/OpenAI/Ollama)
│   │   └── web-research.ts        # Pesquisa web HTTPS allowlisted (DuckDuckGo/Reddit pokeidle.io)
│   ├── preload/
│   │   ├── shell-preload.ts       # API tipada `window.pokeidleShell` (contextIsolation: true)
│   │   ├── game-observer-preload.ts # Preload isolado em cada conta do jogo (telemetry + exec)
│   │   └── ws-bridge-script.ts    # Bridge injetado em document_start no main-world do jogo
│   └── renderer/                  # INTERFACE REACT (Linear Dark Charcoal Workspace)
│       ├── index.css              # Tokens semânticos Dark Charcoal (padrão) e Light Mode
│       ├── App.tsx                # Shell principal, estado sincronizado e roteamento de páginas
│       └── components/            # Sidebar, TopBar, StatusFooter, CoachDrawer e 6 páginas
└── tests/                         # 16 suítes Vitest (69 testes)
```

---

## 2. Regra de Isolamento `src/core/`

Nenhum arquivo dentro de `src/core/` importa `'electron'`. Isso garante que:
- Toda lógica de negócio (fórmulas da Wiki, planejamento de compras, rotas, parser, RAG, verificação do atualizador) seja testada em milissegundos no Node/Vitest — inclusive no CI Ubuntu sem binário do Electron (`ELECTRON_SKIP_BINARY_DOWNLOAD=1`).

---

## 3. Fluxo de Telemetria e Automação (WebSocket Bridge)

```text
Servidor pokeidle.io (WebSocket)
        │  welcome (hunts, catalogoBolas, itensNossos, estado)
        │  estado  (level, gold, huntSlug, noCentro, items, balls, diaSazonal, ativo, twitch, kick)
        ▼
ws-bridge-script.ts (main-world, document_start)
        │  same-origin window.postMessage
        ▼
game-observer-preload.ts (contexto isolado)
        │  merge WS (autoritativo) + DOM (XP/h, Gold/h, desconexão)
        │  ipcRenderer.send('game:telemetry' | 'game:hunts-catalog' | 'game:pokemon-inspected')
        ▼
WindowManager (src/main/window-manager.ts)
   ├── Atualiza estado em memória e faz broadcast para a UI React
   ├── Timer 5s: sampleSystemMetrics() -> CPU % e RAM real por WebContentsView
   ├── Timer 5s: tickScriptRoutes()    -> evaluateRouteTick() -> troca hunt / auto-escala
   ├── Timer 60s: checkLiveBonusAlerts()-> notifica Windows se bônus Twitch/Kick <= 15 min
   └── Reação a centro: evaluateRecoveryTrigger() -> HEAL_TEAM -> BUY_ITEM -> RETURN_TO_HUNT
        │  view.webContents.send('game:execute-recovery-plan', steps)
        ▼
game-observer-preload.ts -> ws-bridge-script.ts -> ws.send({ t: 'centro.curar' | 'shop.buy' | 'hunt.select' })
```

### Garantias de Segurança da Automação
- **Rate limiting:** intervalo mínimo de `1,35s` entre comandos WS; rotas respeitam margem de `15s` para nunca colidir com o cooldown oficial de `10s` da Wiki; auto-escala por level-up exige permanência mínima de `60s`.
- **Proteção de áreas especiais:** `inSpecialArea` (`boss.arena`, `mistico`, `safari.dentro`, `casa.dentro`, `torre`) pausa automaticamente as rotas e impede disparos indevidos de recuperação.
- **Proteção de Gold:** `planRestock()` aplica sempre `min(maxGoldToSpend, max(0, currentGold - minGoldToKeep))`.
- **Anti-loop de morte:** mais de `maxDeathsIn5Min` mortes em 5 min colocam a conta em `paused_loop` e pausam rotas até o usuário rearmar.

---

## 4. Agente Especialista (Wiki + Meta + Web + LLM)

Quando o usuário envia uma pergunta em **Coach IA**:
1. `buildLiveAccountContext()` injeta o estado real da conta (nível, Pokémon ativo/tipos, Gold, Dia Sazonal, Shield do Novato, rota ativa, último Pokémon escaneado e top 3 rotas recomendadas).
2. `searchWiki()` recupera os trechos mais relevantes por BM25 entre as **378 seções** de `wiki-index.json`.
3. `searchCommunityMeta()` seleciona até 2 guias curados da comunidade `pokeidle.io` compatíveis com a pergunta e a faixa de nível.
4. Se `settings.ai.webResearchEnabled !== false`, `searchPokeIdleCommunityWeb()` consulta DuckDuckGo/Reddit (HTTPS allowlisted, timeout `5,5s`, cache `15 min`, filtro contra jogos antigos).
5. No modo `local`, `answerLocallyWithWiki()` sintetiza a resposta imediatamente com citações; nos modos `gemini`, `openai` ou `ollama` (restrito a `localhost`), envia o prompt fundamentado ao modelo e faz fallback automático para o modo local em caso de erro de rede/chave.

---

## 5. Auto-Updater Portátil Silencioso (`wscript.exe`)

- **Descoberta:** consulta `https://api.github.com/repos/Jdmatta/pokeidle-companion/releases/latest`.
- **Segurança:** valida domínio oficial do GitHub (`github.com` / `objects.githubusercontent.com`), cabeçalho PE (`MZ`), tamanho mínimo e digest **SHA-256** contra `PokeIdle-Companion.exe.sha256`.
- **Troca in-place zero-console (`IN_PLACE_SWAP_VBS`):**
  - Executa `C:\Windows\System32\wscript.exe //B //Nologo <temp>.vbs` desanexado (`wscript.exe` é subsistema GUI do Windows — nunca abre janela do Windows Terminal).
  - Lê caminhos direto de `WScript.Shell.Environment("Process")` (Unicode e caracteres especiais como `!` ou `%` seguros).
  - Aguarda o PID antigo encerrar via WMI em memória, move o `.exe` atual para `.old`, copia o binário validado, faz rollback automático se falhar, registra tudo em `app.log`, reabre o `.exe` atualizado e se auto-exclui.
  - **Trava anti-loop (`attempt-state.json`):** pausa o auto-reinício se a mesma versão falhar 2 vezes dentro de 10 minutos.
