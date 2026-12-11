# Documentação — PokeIdle Companion (`v2.1.0`)

Bem-vindo à documentação completa do **PokeIdle Companion**, um aplicativo desktop Windows **100% local** criado para jogar, monitorar, estudar e automatizar rotinas no MMO **PokeIdle** (`https://pokeidle.io`) seguindo rigorosamente as regras e fórmulas oficiais da Wiki.

---

## Contexto do Projeto

O **PokeIdle Companion** nasceu para resolver problemas práticos do dia a dia de quem joga PokeIdle no PC:

1. **Não perder farm sem querer:** fechar a aba do navegador encerra a caça. O app roda em Electron sem *background throttling* e minimiza para a **Bandeja do Sistema (System Tray)** ao clicar no `X`.
2. **Gerenciar até 4 contas isoladas:** respeitando o teto de 4 contas do grupo de vínculo da Wiki, cada conta roda em uma sessão totalmente separada (`persist:pokeidle-<id>`), com monitoramento real de **RAM por conta**, **CPU**, XP/h, Gold/h e status.
3. **Analisar Pokémon automaticamente sem colar ficha:** ao abrir qualquer ficha dentro do jogo (Equipe, Depot, Coleção ou Mercado), o scanner lê os dados e mostra veredito (Guardar, Mercado, Sacrifício, Oferenda ou NPC), taxas reais, Speed IV e Estudo de Build.
4. **Automação segura via Script WebSocket direto:** em vez de cliques frágeis na tela, o app observa o WebSocket autenticado da sua sessão e executa comandos reais (`centro.curar`, `shop.buy`, `hunt.select`) com **proteção rígida de Gold** (`maxGoldToSpend` / `minGoldToKeep`), **proteção anti-loop de morte** e **7 Rotas Script adaptativas** baseadas no nível e Pokémon ativo da conta.
5. **Agente Especialista integrado (Wiki + Comunidade + Web):** combina todas as **378 seções da Wiki oficial** + **8 guias verificados da comunidade `pokeidle.io`** + pesquisa web opcional para tirar dúvidas e montar estratégias sem inventar números.
6. **Fácil de compartilhar e atualizar:** um único executável portátil (`PokeIdle-Companion.exe`) sem instalador, que se atualiza sozinho no **mesmo arquivo** com validação **SHA-256** e troca silenciosa (`wscript.exe`).

---

## Princípios e Limites de Segurança

- **100% Local:** dados, sessões, logs e chaves de API (criptografadas via **Windows DPAPI / `safeStorage`**) ficam exclusivamente no seu computador (`%APPDATA%\pokeidle-companion\`). Não existe servidor intermediário.
- **Fidelidade à Wiki oficial:** fórmulas de XP cúbico, efetividade amplificada na hunt (`×2,5`, `×5,5`, `×0,333`, `×0,167`, `×0`), taxas de captura, pedras (`0,2% / 0,35% / 0,5%`), Outland (Nv 150+, sem Shiny), cooldown de 10s e regras de Mercado seguem a Wiki sem invenções.
- **Respeito a plataformas externas:** as páginas de **Twitch** e **Kick** funcionam como radar de streamers oficiais, controle de janela compacta/muda, favoritos, pontos anotados e alertas de expiração — sem bots de view-farming oculto nem resgate automatizado em sites de terceiros.

---

## Mapa da Documentação

| Arquivo | Para quem é | O que contém |
| --- | --- | --- |
| [PASSO-A-PASSO.md](./PASSO-A-PASSO.md) | Jogadores e amigos | Guia prático do zero: instalação, contas, bandeja, Rotas Script, Recuperação/Compras NPC, Coach IA, Pokédex, Twitch/Kick e logs. |
| [ARQUITETURA.md](./ARQUITETURA.md) | Desenvolvedores / IA | Estrutura de pastas (`src/core`, `src/main`, `src/preload`, `src/renderer`), WebSocket Bridge, motor de rotas, RAG da Wiki e auto-updater silencioso. |
| [DESENVOLVIMENTO-E-RELEASE.md](./DESENVOLVIMENTO-E-RELEASE.md) | Manutenção e evolução | Como rodar em dev, executar os 69 testes, atualizar a Wiki indexada e publicar novas releases automáticas no GitHub. |
