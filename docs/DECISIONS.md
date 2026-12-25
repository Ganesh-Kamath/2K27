# 2K27 — Architectural & Engineering Decisions

## ADR-001: React 19 + Vite + TypeScript (Strict)
- **Decision:** Use React 19, Vite 6, and TypeScript with `strict: true`, `noUncheckedIndexedAccess: true`, and ESLint `@typescript-eslint/no-explicit-any: error`.
- **Rationale:** Fast local builds, clean SPA bundling for Netlify, zero runtime overhead, and strong compile-time guarantees for complex multi-module data models.

## ADR-002: Vanilla CSS with Centralized Design Tokens
- **Decision:** Use CSS custom properties (`src/design-system/tokens.css`) and modular CSS files rather than adding Tailwind or a CSS-in-JS runtime.
- **Rationale:** Guarantees full control over warm charcoal/espresso dark mode, light mode, reduced-motion rules, tabular numerals, and zero extra dependencies.

## ADR-003: Mobile Navigation Without Bottom Bar
- **Decision:** Desktop uses a persistent collapsible left sidebar with expandable sections; mobile uses a top bar with a three-line hamburger button opening a full-screen navigation overlay.
- **Rationale:** Matches the locked design specification and scales cleanly as new modules are added without crowding mobile screens.

## ADR-004: Local-First IndexedDB Before Cloud Sync
- **Decision:** All data and media persist locally in IndexedDB first; Supabase integration is optional and layered on via an offline sync queue.
- **Rationale:** Ensures January 1 capture works reliably even offline or without cloud credentials configured.
