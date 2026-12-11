# PokeIdle Companion — SPECS (V1)

## 1. Objetivo
App Desktop Windows (`100% local`) para acompanhar e escalar no PokeIdle (`https://pokeidle.io`), evitando fechamentos acidentais, mantendo o jogo ativo em segundo plano, oferecendo um Coach em tempo real minimalista (sem checklists gigantes) e analisando Pokémon automaticamente ao abrir qualquer ficha in-game — com suporte a até 4 contas isoladas e fácil distribuição para amigos via `.exe` portátil.

## 2. Escopo V1
1. **Janela Desktop + Bandeja (System Tray):**
   - Botão fechar (`X`) minimiza para a bandeja por padrão; encerramento real apenas pelo menu da bandeja (`Sair de verdade`) ou `Ctrl+Q`.
   - `backgroundThrottling: false` + flags Chromium anti-throttling para manter a hunt viva em segundo plano.
2. **Multi-contas Isoladas (até 4):**
   - Cada conta roda em `WebContentsView` com `partition: "persist:pokeidle-<id>"`.
   - Teto rígido de **4 contas** respeitando a regra de grupo de vínculo da Wiki para saques de Gemas.
3. **Dashboard Multi-contas (`Resumo`):**
   - Cards para cada conta: status (caçando, Centro Pokémon, desconectada, ociosa), nível, hunt, XP/h, Gold/h, próximo marco de região + ETA, último Pokémon analisado e atalho para abrir/recarregar.
   - Exportação de resumo formatado para compartilhar no Discord com amigos.
4. **HUD Minimalista (Pílula + Gaveta Retrátil `Ctrl+H`):**
   - Pílula discreta na barra superior com status/alerta atual ou último Pokémon inspecionado.
   - Gaveta lateral acoplada de `360px` com 4 abas:
     - **Coach:** 1 ação principal agora + no máximo 2 dicas rápidas para a faixa de nível + próximo marco cúbico de região + botão copiar p/ Discord. Sem checklists longas.
     - **Pokémon:** detecção automática em tempo real ao abrir qualquer ficha no jogo (read-only `MutationObserver` + clique), exibindo veredito prático (`Guardar/Treinar`, `Vender no Mercado`, `Sacrifício`, `Oferenda`, `NPC`), regras de Gemas/Proteção, pontos de Sacrifício, desconto de Speed e histórico recente da sessão + modo editar/simular opcional.
     - **Tipos:** matriz 18×18 amplificada da hunt (`×2,5`, `×5,5`, `×0,333`, `×0,167`, `×0`) + Dia Sazonal + Shield do Novato (< mediana `1.605`).
     - **⏰ Relógios BRT:** contagens regressivas para Passe (`00:00`), Dia Sazonal/Prey/Bosses/Torre (`18:00`), Showdown (`Qua 20:00`), Semanal PvP/Top Catch/Torre (`Sáb 23:59`) e Raid Gigantamax (`Ter 12h–Seg 16h / Seg 20h`).

## 3. Segurança e Regras
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Somente leitura in-game na V1 (sem cliques automáticos; V2 construirá automações ativas sobre esta base).
- Nunca armazenar senhas ou tokens; login feito direto nas partições oficiais.
- Allowlist de navegação para domínios PokeIdle/Hub/OAuth; links externos abrem via `shell.openExternal`.
