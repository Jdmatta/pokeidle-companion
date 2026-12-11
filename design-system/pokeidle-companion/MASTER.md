# Design System Master File — PokeIdle Companion (v2.0.0)

**Direction:** Linear / Raycast Dark Charcoal Desktop Workspace × Tactile Pokémon Field Instrument (`PokeOrb`)
**Modes:**
- **Dark Charcoal Workspace** (`html[data-theme='dark']`, default): Deep charcoal sidebar `#101013`, primary canvas `#151519`, elevated cards `#1b1b20`, inner sheets `#18181d`, crisp `rgba(255,255,255,0.08)` hairlines, high-legibility `#eeeef2` ink, subtle violet accent `#8b5cf6` / `#c4b5fd`.
- **Linear Light Mode** (`:root` toggle): Crisp `#ffffff` canvas, `#f6f6f7` sidebar, `#f4f4f6` wash, `#141417` ink, `#7c3aed` violet accent.

## Semantic Tokens (`src/renderer/index.css`)
- **Sidebar:** `#101013` / `#f6f6f7` (`--color-sidebar`)
- **Canvas:** `#151519` / `#ffffff` (`--color-canvas`)
- **Wash / Card:** `#1b1b20` / `#f4f4f6` (`--color-wash`)
- **Inner Sheet:** `#18181d` / `#ffffff` (`--color-surface`)
- **Chip / Active Nav:** `#23232a` / `#ebebef` (`--color-chip`)
- **Primary Ink:** `#eeeef2` / `#141417` (`--color-ink`)
- **Muted Text:** `#9e9eab` / `#5e5e68` (`--color-muted`)
- **Subtle Caption:** `#6e6e7a` / `#868692` (`--color-subtle`)
- **Hairline Rule:** `rgba(255,255,255,0.08)` / `#e7e7ec` (`--color-rule`)
- **Violet Accent / CTA:** `#8b5cf6` / `#7c3aed` (`--color-accent`, `--color-cta-bg`)
- **Alert Crimson:** `#f0523a` / `#e3350d` (`--color-poke`)
- **VIP Sun:** `#eab308` / `#f2e97c` (`--color-sun`)
- **Live Emerald:** `rgba(34,197,94,0.14)` / `#4ade80` (`--color-sage-soft`, `--color-sage-ink`)

## Shell Architecture
- **TopBar (`38px`):** Frameless draggable header (`titleBarOverlay` synchronized to theme) with active section breadcrumb, workspace account context selector, auto-update pill, scanned Pokémon pill, theme toggle, and `Ctrl+H` right-drawer toggle on game tabs.
- **Left Sidebar (`216px` open / `56px` collapsed):** Workspace nav (`Início`, `Atividade`, `Automação`, `Coach IA`), `Minhas contas (X/4)` with live status dot + Nv + real per-account RAM MB + `+ Nova conta`, `Lives oficiais` (`Twitch` & `Kick` with online counters), and bottom `Configurações` + `Sessão local`.
- **Main Stage:** Full-width 2-column workspace views OR native PokeIdle `WebContentsView` paired with the collapsible `372px` right `CoachDrawer`.
- **Status Footer (`26px`):** Real-time `CPU % · RAM · contas · Script WS` from `app.getAppMetrics()` + `Atividade & logs` and version links.

## Typography
- **Sans:** Inter / SF Pro / system-ui, sentence case, tight tracking (`-0.012em`), weights 400–600.
- **Mono:** JetBrains Mono with `tabular-nums` for CPU/RAM metrics, levels, XP/h, Gold budgets, channel points, capture ROI, IVs, and BRT clocks.
