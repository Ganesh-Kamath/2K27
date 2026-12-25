# 2K27 — Design System

## Aesthetic Direction

**Premium Minimal × Apple-inspired × Playful**

- **Default Theme:** Sophisticated dark mode built on warm charcoal (`#12100E`, `#181512`) and espresso surfaces (`#1E1A16`, `#26211C`), never pure `#000000`.
- **Light Theme:** Warm alabaster and ivory (`#FAF7F2`, `#F2ECE2`) with deep espresso ink (`#1A1612`).
- **Accents:** Champagne gold (`#D4AF6A`) for primary highlights, milestones, and active focus; muted sage (`#7D9B84`) for completion, health, and calm confirmation.
- **Forbidden Patterns:** Generic blue-purple gradients, neon colors, excessive glassmorphism, and repetitive default bento-grid templates.

## Typography

- **Interface Sans:** `Inter`, `-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"`, `sans-serif`
- **Editorial Serif:** `Newsreader`, `Georgia`, `serif` — used selectively for dates, milestones, memory titles, and reflection headers.
- **Monospace / Tabular:** `JetBrains Mono`, `ui-monospace`, `monospace` with `font-variant-numeric: tabular-nums` for financial figures, timers, and statistics.

## Geometry, Surfaces & Motion

- **Radii:** Balanced rounded corners (`6px` sm, `10px` md, `14px` lg, `18px` xl) — avoiding excessive pill shapes except on compact status chips.
- **Borders:** Hairline tactile borders (`rgba(244, 239, 230, 0.08)` dark / `rgba(26, 22, 18, 0.09)` light).
- **Motion:** Fluid transitions (`150ms`–`240ms cubic-bezier(0.22, 1, 0.36, 1)`) with `@media (prefers-reduced-motion: reduce)` respected globally.
- **Focus:** High-contrast champagne-gold focus rings (`2px solid var(--accent-gold)`) visible on keyboard navigation.
