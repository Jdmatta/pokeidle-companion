# PokeIdle Companion — SPECS

## 1. Objetivo
App Desktop Windows (`100% local`) para acompanhar, estudar e automatizar rotinas permitidas no PokeIdle (`https://pokeidle.io`), evitando fechamentos acidentais, mantendo o jogo ativo em segundo plano, oferecendo um Coach em tempo real + Estudos táticos da Wiki, analisando Pokémon automaticamente ao abrir qualquer ficha in-game e recuperando automaticamente mortes na hunt com reposição segura de consumíveis no Market NPC.

## 2. Escopo Implementado
1. **Janela Desktop + Bandeja (System Tray) + Modo Noturno:**
   - Botão fechar (`X`) minimiza para a bandeja por padrão; encerramento real apenas pelo menu da bandeja (`Sair de verdade`) ou `Ctrl+Q`.
   - `backgroundThrottling: false` + flags Chromium anti-throttling para manter a hunt viva em segundo plano.
   - Tema **Claro (Gallery)** e **Noturno (Warm Obsidian)** persistido em `config.json`, com alternância rápida no topo e `titleBarOverlay` sincronizado no Windows.
2. **Multi-contas Isoladas (até 4):**
   - Cada conta roda em `WebContentsView` com `partition: "persist:pokeidle-<id>"`.
   - Teto rígido de **4 contas** respeitando a regra de grupo de vínculo da Wiki para saques de Gemas.
3. **Dashboard Multi-contas (`Contas`):**
   - Cards para cada conta: status (caçando, Centro Pokémon, desconectada, ociosa), nível, hunt, XP/h, Gold/h, próximo marco de região + ETA, selo de automação ativa, último Pokémon analisado e atalho para abrir/recarregar.
   - Exportação de resumo formatado para compartilhar no Discord com amigos.
4. **Automação de Recuperação & Reposição NPC (`Auto`):**
   - Permitida pelos Termos de Uso do PokeIdle (`Automações → Automação de fora do jogo`) com cadência segura de ≥ 1,6s entre interações de UI.
   - Ao detectar queda no Centro Pokémon (`inPokemonCenter`), executa em sequência:
     1. Curar equipe na Enfermeira Joy (`HEAL_TEAM`).
     2. Comprar Poções, Revives e Pokébolas configuradas no Market NPC (`BUY_ITEM`), respeitando rigorosamente **`maxGoldToSpend`** (teto por ciclo) e **`minGoldToKeep`** (reserva intocável na bolsa), em ordem de prioridade (Poções → Revives → Bolas).
     3. Retornar à mesma hunt (`pinnedHuntName` ou última hunt detectada `lastKnownHunt`) via Mapa (`RETURN_TO_HUNT`).
   - **Disjuntor Anti-Loop de Morte:** pausa automaticamente se exceder `maxDeathsIn5Min` (padrão 3) em 5 minutos para impedir perda em cascata de 10% de XP.
   - Simulador ao vivo do orçamento do ciclo, gatilho manual e log com carimbo de horário.
5. **HUD Minimalista (Pílula + Gaveta Retrátil `Ctrl+H`, `372px`, 5 abas):**
   - **Coach (`Ao vivo` | `Estudos`):**
     - *Ao vivo:* 1 ação principal agora + próximo marco cúbico de região + até 2 dicas rápidas + botão copiar.
     - *Estudos:* Laboratório de Multiplicador de XP (`combineXpMultipliers`), Estudo de Captura & Custo/Pokébola (`calculateCaptureTable`) e 5 Cadernos Táticos da Wiki (`STUDY_MODULES`).
   - **Poké:** detecção automática em tempo real ao abrir qualquer ficha no jogo, exibindo veredito prático, taxas reais de Gemas/Coins, desconto de IV de Speed, **Estudo de Build** (Alcance PvP, Z-Move Físico vs Especial, Investida física, ROI de Refino) + simulador manual opcional.
   - **Auto:** configuração completa de auto-recuperação, compras NPC, orçamento de Gold, disjuntor anti-loop e logs.
   - **Tipos:** matriz 18×18 amplificada da hunt (`×2,5`, `×5,5`, `×0,333`, `×0,167`, `×0`) + Dia Sazonal + Shield do Novato (< mediana `1.605`).
   - **BRT:** contagens regressivas oficiais BRT para Passe, Dia Sazonal/Prey/Bosses/Torre, Showdown, Semanal e Raid Gigantamax.

## 3. Segurança e Regras
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Nenhum segredo, token, cookie ou dado sensível salvo no repositório (`.gitignore` endurecido).
- Allowlist de navegação para domínios PokeIdle/Hub/OAuth; links externos abrem via `shell.openExternal`.
- Nenhuma mecânica inventada: 100% das fórmulas, preços NPC e chances vêm diretamente da Wiki oficial do PokeIdle.
