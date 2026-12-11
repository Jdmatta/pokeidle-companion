# PokeIdle Companion

App desktop Windows 100% local para jogar e escalar no **PokeIdle**, com suporte a até **4 contas isoladas**, proteção na bandeja do sistema contra fechamento acidental, **Coach em tempo real**, **análise automática de Pokémon** ao abrir a ficha no jogo, guia de **Tipos/Dia Sazonal** e **relógios BRT** dos eventos do servidor.

## Rodando localmente

```powershell
npm install
npm run dev
```

## Testes e Build

```powershell
npm test
npm run typecheck
npm run build
```

## Gerar `.exe` portátil para compartilhar com amigos

```powershell
npm run dist
```

O executável será gerado em `release/PokeIdle-Companion-1.0.0-portable.exe`. Cada pessoa roda localmente no próprio PC sem servidor nem compartilhamento de sessão.
