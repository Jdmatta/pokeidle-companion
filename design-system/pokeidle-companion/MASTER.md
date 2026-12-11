# Design System Master File — PokeIdle Companion

**Direction:** Warm Gallery Minimalism (`adamperlis.com` reference) × Tactile Pokémon Field Instrument
**Modes:**
- **Light Gallery Canvas** (`html` default): Pure `#FFFFFF` canvas, Warm Stone mats (`#F5F5F2`, `#EFEFEB`), charcoal ink `#161615`.
- **Warm Obsidian Night Mode** (`html[data-theme='dark']`): Warm charcoal obsidian `#111110` canvas, stone-dark mats (`#1A1A18`, `#242421`), inner sheets `#151513`, warm parchment ink `#F4F4F0`, soft hairline rules `#2A2A26`. Zero harsh neon gamer glare.

## Semantic Tokens (`src/renderer/index.css`)
- **Canvas:** `#FFFFFF` / `#111110` (`--color-canvas`)
- **Surface Wash / Mat:** `#F5F5F2` / `#1A1A18` (`--color-wash`)
- **Inner Sheet:** `#FFFFFF` / `#151513` (`--color-surface`)
- **Chip / Index Pill:** `#EFEFEB` / `#242421` (`--color-chip`)
- **Primary Ink:** `#161615` / `#F4F4F0` (`--color-ink`)
- **Muted Body Text:** `#666660` / `#B0B0A8` (`--color-muted`)
- **Subtle Caption:** `#8A8A85` / `#86867F` (`--color-subtle`)
- **Hairline Rule:** `#EBEBE7` / `#2A2A26` (`--color-rule`)
- **Poké Crimson Accent:** `#E3350D` / `#F04B26` (`--color-poke`)
- **Master/Rare Lilac:** `#F2E6FC` / `rgba(168,85,247,0.18)` (`--color-lilac`)
- **Pikachu Butter Sun:** `#F2E97C` / `#E8DC62` (`--color-sun`)
- **Focus Ring:** `#009DFF` / `#38BDF8` (`--color-glass`)

## Typography
- **Sans:** SF Pro / Inter neo-grotesque, sentence case, tight tracking (`-0.014em`), weights 400–600.
- **Mono:** JetBrains Mono with `tabular-nums` for levels, XP/h, Gold budgets, capture ROI, IVs, index pills (`01`–`04`), and BRT clocks.

## Motifs
- **Poké-Orb Companion (`PokeOrb`)**: tactile liquid-chrome/porcelain Pokéball sphere with specular sheen and status LED paired with a floating frosted speech bubble.
- **Editorial Viewfinder Brackets**: `1px` corner marks (`--color-faint`) inside the Pokédex auto-scanner frame.
- **Floating Circular Controls**: `rounded-full` controls on a frameless draggable titlebar with native Windows `titleBarOverlay` synchronized to Light/Dark mode.
