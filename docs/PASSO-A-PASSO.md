# Guia Passo a Passo — PokeIdle Companion

Este guia explica como instalar, configurar e usar cada área do **PokeIdle Companion** do zero até o farm automatizado com **Rotas Script**.

---

## 1. Instalação e Atualização Automática

1. Baixe o executável portátil de nome fixo (apenas uma vez):
   - https://github.com/Jdmatta/pokeidle-companion/releases/latest/download/PokeIdle-Companion.exe
2. Salve o `PokeIdle-Companion.exe` em uma pasta fixa (ex.: `Documentos\PokeIdle\`).
3. Abra o arquivo normalmente. Não precisa instalar nada.
4. **Atualizações automáticas:** o app verifica novas versões no GitHub a cada 30 min (ou em **Configurações → Verificar**). Quando há atualização:
   - Ele baixa a nova versão, valida o hash **SHA-256** e exibe um aviso de 15s na barra superior (com botão para **Adiar**).
   - Ao aplicar, fecha o app, substitui silenciosamente o **mesmo `PokeIdle-Companion.exe`** via `wscript.exe` (sem abrir janelas pretas) e reabre atualizado mantendo todas as suas contas logadas.

---

## 2. Configurando suas Contas (até 4 isoladas)

1. Na barra lateral esquerda, em **Minhas contas**, clique em **Conta 1 (Main)** e faça login normalmente no `pokeidle.io`.
2. Para adicionar contas secundárias (limite de 4 pela regra do grupo de vínculo da Wiki), clique em **+ Nova conta** na sidebar ou na página **Início**.
3. Cada conta possui cookies/sessão totalmente isolados e exibe abaixo do nome:
   - Status ao vivo (`Rodando`, `Centro`, `Offline` ou `Pronta`);
   - Nível do treinador (`Nv X`);
   - Consumo real de memória RAM (`MB`).
4. **Proteção contra fechar sem querer:** ao clicar no `X` da janela, o app minimiza para a **bandeja do Windows** (perto do relógio) e suas contas continuam caçando. Para encerrar de verdade, clique com o botão direito no ícone da bandeja → **Sair** (ou pressione `Ctrl+Q`).

---

## 3. Navegação do Workspace

- **Barra lateral esquerda (retrátil):**
  - **Início:** visão geral de todas as contas, XP/h, Gold/h, progresso até a próxima região, CPU/RAM e agenda oficial de resets (horário de Brasília — BRT).
  - **Atividade:** linha do tempo unificada de ações da automação e Pokémon lidos + visualizador do log técnico (`app.log`).
  - **Automação:** **Rotas Script (Agente)** + **Recuperação & Compras NPC**.
  - **Coach IA:** chat em altura cheia com o Agente Especialista + Laboratório de XP + ROI de Captura + 5 Cadernos Táticos da Wiki.
  - **Minhas contas:** abre a tela real do PokeIdle (com o painel lateral direito `Ctrl+H` para Coach, Pokédex automática, Auto, Lives, Tipos e BRT).
  - **Twitch / Kick:** radar de streamers oficiais ao vivo, pontos anotados, favoritos, player em janela compacta/muda e timers de bônus.
  - **Configurações:** tema (Escuro Charcoal / Claro), bandeja, notificações, player de lives, auto-updater, provedor de IA (Wiki Local / Gemini / OpenAI / Ollama) e diagnóstico DOM/WS.
- **Troca de conta de contexto:** nas telas do workspace (`Automação`, `Coach IA`, `Twitch`, `Kick`), se você tiver mais de 1 conta, escolha qual conta está gerenciando no seletor **Conta:** na barra superior.

---

## 4. Usando a Pokédex Automática (Durante o Jogo)

1. Abra sua conta na barra lateral e certifique-se de que o painel direito está aberto (`Ctrl+H`).
2. Dentro do PokeIdle, basta **clicar em qualquer Pokémon** (Equipe, Depot, Coleção ou Mercado).
3. O app lê a ficha automaticamente (sem precisar copiar/colar) e abre a aba **Poké** mostrando:
   - **Veredito prático:** Guardar/Treinar, Vender no Mercado (com regra de Gemas/Coins), Sacrifício (quantos pontos vale), Oferenda ou Venda ao NPC;
   - **Multiplicador real** (Potência × Shiny × Lendário) e **desconto de Speed IV**;
   - **Estudo de Build:** recomendação de Z-Move (Físico vs Especial), Alcance no PvP e prioridade de Refino (`+N`).

---

## 5. Configurando Automação: Recuperação & Compras NPC

Antes de deixar AFK, configure sua proteção financeira em **Automação → Recuperação & NPC**:

1. **Verifique o selo verde `WS ativo (X hunts)`** no canto superior direito. Se aparecer `Aguardando WS`, recarregue a aba da conta no jogo uma vez.
2. Ligue **Recuperar ao morrer na hunt** (cura na Enfermeira Joy e volta para a hunt via Script WS).
3. Se quiser reposição automática, ligue **Comprar itens no Market NPC** e defina sua **Proteção de Gold**:
   - **Gold máx. p/ gastar:** limite máximo de Coins gastos em um único ciclo de compra.
   - **Gold mín. na bolsa:** piso intocável que o app **nunca** gasta (protege sua reserva).
   - **Pausar após mortes (5m):** trava anti-loop (padrão `3`) para pausar a automação se você estiver morrendo repetidamente e perdendo 10% de XP.
4. Na **Lista de compras NPC**, habilite apenas as poções, revives e pokébolas desejadas com `Se ≤` (estoque mínimo) e `Alvo` (até quanto completar).
5. Confira o cartão **Simulação do ciclo** à direita para ver exatamente o que será comprado e quanto restará na bolsa. Você pode testar na hora clicando em **Comprar itens agora (Script)**.

---

## 6. Ativando Rotas Script Adaptativas (Farm & Grind)

Na aba **Automação → Rotas Script**, o Agente Especialista analisa automaticamente os dados reais da conta selecionada (**nível**, **Pokémon ativo/tipos**, **catálogo real de hunts liberadas**, **Dia Sazonal**, **Shield do Novato**, **VIP**, **Gold** e **mortes recentes**) e monta **7 rotas prontas**:

1. **Rush de XP (Subir Nível):** escolhe hunts liberadas com vantagem elemental (`×2,5` / `×5,5`) e **auto-escala** automaticamente para a próxima hunt melhor assim que você sobe de nível (com espera mínima de 60s para evitar trocas excessivas).
2. **Farm de Gold (Coins/h):** prioriza hunts de clear speed rápido na faixa segura (~55%–85% do nível) para maximizar lucro líquido sem torrar Gold em poções.
3. **Grind de Abates (Ao2 / Bestiário):** foca em 1-shot constante (zero cura) priorizando espécies de 2 tipos para acumular rapidamente 150k (Ao2) / 300k (TM) do inicial e degraus do Bestiário (25k / 50k / 100k).
4. **Farm de Pedra:** escolha qualquer um dos **18 tipos** no seletor; prioriza 3ª evolução (`0,5%`) e 2ª evolução (`0,35%`) daquele tipo.
5. **Caça Shiny & Captura (ROI):** sempre fora da Outland (que nunca gera Shiny), priorizando 1ª evolução (maior taxa base de captura).
6. **Outland (Drops Raros & Mercado):** desbloqueada no **Nv 150+** para farmar Boss Token, Fragmento de Chave, Fragmento de Shiny Stone, Fragmento de Bicicleta e Osso do Sacrifício. Antes do Nv 150, mostra exatamente quantos níveis e XP faltam.
7. **Rotação Inteligente (Multi-Etapas):** alterna automaticamente entre blocos temporizados de `XP Rush → Gold/Outland → Abates`.

### Como executar uma rota:
- Se o Pokémon ativo ainda não tiver sido detectado automaticamente, ajuste o **Tipo do ativo** na barra superior da aba.
- Clique na rota desejada na coluna esquerda e confira as etapas na coluna direita.
- (Opcional) Clique em **Aplicar kit NPC** para configurar automaticamente as poções/revives/bolas ideais para o nível da rota (seus limites de Gold nunca são sobrescritos).
- Clique em **Iniciar Rota Script (WS)** — ou clique em **Ir agora** em qualquer etapa individual para trocar de hunt em 1 clique.
- **Segurança:** a rota respeita o cooldown oficial de 10s (usa margem de 15s) e **pausa sozinha** se você entrar em Boss, Torre Eterna, Safari, Casa ou Arena Mística.

---

## 7. Usando o Agente Especialista (Coach IA)

Acesse **Coach IA** na sidebar (ou `Coach → Chat IA` no painel lateral durante o jogo):

1. **Modo padrão gratuito (`Wiki Local + Meta + Web`):** funciona sem precisar de API Key, cruzando os dados da sua conta + 378 seções da Wiki + 8 guias da comunidade + pesquisa web opcional.
2. **Conectar IA avançada (opcional):** em **Configurações → Agente Especialista do Coach**, escolha **Gemini**, **OpenAI** ou **Ollama (local)** e cole sua API Key (salva criptografada localmente com DPAPI do Windows).
3. Exemplos de perguntas úteis:
   - *"Monte uma rota de Farm e Grind para minha conta"*
   - *"Qual a melhor forma de farmar Gold e XP no meu nível?"*
   - *"Avalie meu último Pokémon escaneado"*
   - *"Outland vs Shiny: o que compensa mais agora?"*

---

## 8. Twitch & Kick (Bônus de +15% XP / Captura / Shiny)

1. Primeiro, vincule sua conta Twitch e/ou Kick dentro do próprio PokeIdle (painel do treinador).
2. Abra **Twitch** ou **Kick** na sidebar para ver os streamers oficiais sincronizados ao vivo pelo jogo.
3. Marque seus canais favoritos (`★`), clique no valor de pontos para **anotar seu saldo** em cada canal e escolha se quer abrir a janela no modo **Compacta (680×430)** e **Mudo**.
4. Clique em **Assistir** para abrir a live na sessão isolada daquela conta (mantendo logins separados entre suas contas do jogo).
5. O painel da direita mostra os timers regressivos dos bônus ativos (`+15% XP`, `+15% Captura`, `+15% Shiny`), dispara alerta no Windows quando faltar `≤ 15 min` e calcula quanto tempo de live falta para cada pacote (`1h / 3h / 5h / 10h`).

---

## 9. Diagnóstico e Resolução de Problemas

- **Ver logs de bugs ou atualizações:** abra **Atividade** na sidebar (coluna direita `app.log`) ou clique em **Atividade & logs** no rodapé. O botão de pasta abre diretamente `%APPDATA%\pokeidle-companion\logs\`.
- **WS desconectado ou compras usando fallback:** recarregue a aba da conta (`↻` no topo ou no card da conta em **Início**) para o bridge capturar o evento `welcome` do servidor.
- **Diagnóstico técnico:** vá em **Configurações → Jogo & Diagnóstico → Diagnóstico** para ver um snapshot JSON do estado do WebSocket, catálogo mapeado e DOM da conta ativa.
