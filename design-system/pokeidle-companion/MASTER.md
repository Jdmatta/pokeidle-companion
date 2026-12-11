# Design System Master File — PokeIdle Companion

**Direction:** Warm Gallery Minimalism (`adamperlis.com` reference) × Tactile Pokémon Field Instrument
**Mode:** Light Gallery Canvas (`#FFFFFF`) with Warm Stone Mats (`#F5F5F2`, `#EFEFEB`) and restrained Pokémon hardware accents.

## Tokens
- **Canvas:** `#FFFFFF` (`--color-canvas`)
- **Surface Wash / Mat:** `#F5F5F2` (`--color-wash`)
- **Chip / Index Pill:** `#EFEFEB` (`--color-chip`), hover `#E4E4DF`
- **Primary Ink:** `#161615` (`--color-ink`)
- **Muted Body Text:** `#666660` (`--color-muted`, >= 5.7:1 on `#FFFFFF` / `#F5F5F2`)
- **Subtle Caption:** `#8A8A85` (`--color-subtle`)
- **Viewfinder Brackets:** `#C6C6C0` (`--color-faint`)
- **Hairline Rule:** `#EBEBE7` (`--color-rule`)
- **Poké Crimson Accent:** `#E3350D` / `#FEF1EE` (Poké-Orb cap, progress hairline, critical alerts)
- **Master/Rare Lilac:** `#F2E6FC` fill / `#8B3DCC` ink (Shiny, Legendary, P4, scanned Pokémon pill)
- **Pikachu Butter Sun:** `#F2E97C` (selection highlight, VIP badge, Shield do Novato, P5 badge)
- **Focus Ring:** `#009DFF` (`--color-glass`)

## Typography
- **Sans:** SF Pro / Inter neo-grotesque, sentence case, tight tracking (`-0.014em`), weights 400–600.
- **Mono:** JetBrains Mono with `tabular-nums` for levels, XP/h, IVs, numbered index pills (`01`–`04`), and BRT clocks.

## Motifs
- **Poké-Orb Companion (`PokeOrb`)**: tactile liquid-chrome/porcelain Pokéball sphere with specular sheen and status LED paired with a floating frosted-white speech bubble.
- **Editorial Viewfinder Brackets**: `1px` `#C6C6C0` corner marks inside the Pokédex auto-scanner frame.
- **Floating Circular Controls**: `rounded-full` warm-stone buttons (`border-black/[0.06]`) on a pure white frameless draggable titlebar.
