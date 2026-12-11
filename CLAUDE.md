# CLAUDE.md — PokeIdle Companion

## Stack
- **Shell/Desktop:** Electron 35+ (`WebContentsView`, `Tray`, `sandbox: true`, `contextIsolation: true`)
- **UI:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + `lucide-react` (Light Gallery + Warm Obsidian Dark Mode)
- **Bundler Electron/Preload:** `esbuild` (`scripts/build-electron.mjs` -> `.cjs`)
- **Testes:** Vitest 3 (`tests/**/*.test.ts`)
- **Empacotamento:** `electron-builder` (`--win portable`)

## Comandos
- `npm test` — executa toda a suíte Vitest
- `npm run typecheck` — checagem estrita TypeScript (`tsc --noEmit`)
- `npm run build` — compila renderer (`dist/renderer`) + main/preloads (`dist/main`, `dist/preload`)
- `npm run dev` — sobe Vite + build Electron + abre o app em modo desenvolvimento
- `npm run dist` — gera o executável portátil Windows em `release/`
- `npx electron . --smoke-test` — valida inicialização da store, preloads e janela sem abrir UI

## Arquitetura
- `src/core/wiki/`: lógica pura da Wiki (XP, Tipos, Pokémon/Refino/Taxas, Captura/ROI, Coach, Estudos de Build, Relógios BRT).
- `src/core/automation/`: planejador de orçamento NPC (`restock-planner.ts`) e máquina de recuperação/disjuntor anti-loop (`recovery-machine.ts`).
- `src/core/parser/`: parsers de ficha de Pokémon e telemetria/Gold/Inventário do HUD.
- `src/main/`: processo principal Electron, gerenciamento de `WebContentsView` por conta, bandeja, tema nativo da barra, store JSON atômica em `userData/config.json` e handlers IPC.
- `src/preload/`: `shell-preload.ts` (API tipada `window.pokeidleShell`) e `game-observer-preload.ts` (observador de fichas/HUD + executor cadenciado de cura, compras NPC e retorno à hunt).
- `src/renderer/`: interface React (barra superior com toggle Claro/Noturno, dashboard multi-contas, gaveta retrátil `372px` com 5 abas: `Coach`, `Poké`, `Auto`, `Tipos`, `BRT`).
