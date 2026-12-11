# CLAUDE.md — PokeIdle Companion

## Stack
- **Shell/Desktop:** Electron 35+ (`WebContentsView`, `Tray`, `sandbox: true`, `contextIsolation: true`)
- **UI:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + `lucide-react`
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
- `src/core/`: lógica pura (fórmulas da Wiki, Coach, Relógios BRT, Parsers de ficha/HUD, Tipos). Sem dependências de Electron/DOM.
- `src/main/`: processo principal Electron, gerenciamento de `WebContentsView` por conta, bandeja, store JSON atômica em `userData/config.json` e handlers IPC.
- `src/preload/`: `shell-preload.ts` (API tipada `window.pokeidleShell`) e `game-observer-preload.ts` (observador *read-only* de fichas e HUD do jogo).
- `src/renderer/`: interface React (barra superior, pílula, dashboard multi-contas, gaveta retrátil `Ctrl+H`).
