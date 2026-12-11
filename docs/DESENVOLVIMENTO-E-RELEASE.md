# Desenvolvimento, Testes e Release — PokeIdle Companion

Guia para rodar localmente, validar alterações, atualizar o índice da Wiki e publicar novas versões com entrega automática para todos os usuários.

---

## 1. Pré-requisitos

- **Node.js 20+** e **npm**
- **Windows 10/11** (para gerar e testar o `.exe` portátil e o swapper `wscript.exe`)
- **Git** e **GitHub CLI (`gh`)** (opcional, para acompanhar workflows/releases)

---

## 2. Comandos Principais (PowerShell)

Entre na pasta do projeto:

```powershell
cd "C:\Users\PC\.gemini\antigravity\scratch\pokeidle-companion"
npm install
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe Vite (hot reload) + build Electron + abre o app em modo desenvolvimento. |
| `npm test` | Executa todas as **16 suítes Vitest (69 testes)**, incluindo teste real de troca silenciosa `wscript.exe` no Windows. |
| `npm run typecheck` | Roda `tsc --noEmit` no projeto inteiro. |
| `npm run build` | Gera produção do renderer (`dist/renderer/`) e main/preloads (`dist/main/`, `dist/preload/`). |
| `npx electron . --smoke-test` | Valida inicialização limpa do processo Electron sem abrir interface interativa. |
| `npm run dist` | Compila produção + empacota `release/PokeIdle-Companion.exe` + gera `release/PokeIdle-Companion.exe.sha256`. |

---

## 3. Checklist Antes de Commitar

Sempre execute a verificação completa antes de subir código:

```powershell
npm test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx electron . --smoke-test
```

Verifique também as invariantes de segurança:
- Zero imports de `'electron'` dentro de `src/core/` (para não quebrar o CI Linux).
- Zero uso de `innerHTML =`, `dangerouslySetInnerHTML` ou `eval(`.
- Nenhum segredo, API key ou arquivo de `release/` / `%APPDATA%` rastreado pelo Git (`.gitignore` já protege).

---

## 4. Como Atualizar a Wiki Oficial Indexada

Se o PokeIdle lançar grandes atualizações na Wiki:

1. Salve o novo texto completo da Wiki em um arquivo `.txt`.
2. Rode o script gerador apontando para o arquivo (consulte `scripts/build-wiki-index.mjs`) para regenerar `src/core/wiki/wiki-index.json`.
3. Rode `npm test` para validar que `tests/coach-agent.test.ts` e `tests/route-planner.test.ts` continuam passando.

---

## 5. Como Publicar uma Nova Release (Auto-Update para Todos)

O repositório possui dois workflows em `.github/workflows/`:
- **`ci.yml`:** roda em todo push na `master` (`npm ci`, `npm test`, `npm run typecheck`, `npm run build` em `ubuntu-latest`).
- **`release.yml`:** disparado automaticamente ao dar push em qualquer tag `v*` — testa, compila `PokeIdle-Companion.exe` + `.sha256` em `windows-latest` e publica o **GitHub Release**.

Passo a passo para publicar uma versão `X.Y.Z`:

1. Atualize a versão em:
   - `package.json` (`"version": "X.Y.Z"`)
   - `src/main/window-manager.ts` (`updateState.currentVersion`)
   - `src/renderer/App.tsx` (`FALLBACK_STATE.update.currentVersion`)
2. Rode toda a bateria de testes e build localmente.
3. Faça commit, push, crie e envie a tag:

```powershell
git add -A
git commit -m "feat(...): vX.Y.Z resumo da mudança"
git push origin master
git tag -a vX.Y.Z -m "vX.Y.Z - Descrição"
git push origin vX.Y.Z
```

4. Acompanhe o build automático em https://github.com/Jdmatta/pokeidle-companion/actions (ou via `gh run list`). Assim que o Release for publicado, todos os usuários com `PokeIdle-Companion.exe` (`v2.0.1+`) receberão a atualização silenciosamente no mesmo arquivo!
