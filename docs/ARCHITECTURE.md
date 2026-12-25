# 2K27 — Architecture

## Technology Stack

- **Framework:** React 19 with TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Build Tool:** Vite 6
- **Routing:** `react-router-dom` v7 (client-side SPA routing with Netlify fallback)
- **Styling:** Vanilla CSS with centralized CSS custom properties (design tokens) in `src/design-system/tokens.css`
- **Icons:** `lucide-react` (consistent outline icon system with selected filled/accent states)
- **Local Persistence (Phase 2):** IndexedDB via Dexie.js + Blob/OPFS media storage
- **Cloud Sync (Phase 2, optional):** Supabase (Auth, PostgreSQL, Storage) when configured via environment variables
- **Testing:** Vitest + React Testing Library + `jsdom`

## Folder Structure

```text
src/
├── app/                # Application shell, router, providers, navigation config
│   ├── layout/         # AppShell, Sidebar, MobileHeader, MobileNavOverlay
│   └── providers/      # ThemeProvider, ToastProvider
├── components/         # Shared reusable UI primitives (Button, Input, Dialog, etc.)
├── design-system/      # CSS tokens, global styles, typography, motion
├── modules/            # Feature modules (home, daily-life, moments, fitness, finance, goals, timeline, places, settings)
├── hooks/              # Shared React hooks
├── services/           # Export, media, sync, and notification services
├── db/                 # IndexedDB / Dexie schema, migrations, repositories (Phase 2)
├── types/              # Shared TypeScript models and domain types
├── utils/              # Pure date, formatting, validation, and calculation utilities
└── tests/              # Unit, integration, and acceptance tests
```

## Architectural Principles

1. **Local-First:** Every write goes to IndexedDB immediately. Cloud sync (when enabled) operates asynchronously via an offline change queue.
2. **Unified Record Model:** All domain records share stable UUIDs, `createdAt`, `updatedAt`, `date` (`YYYY-MM-DD`), `year`, `deletedAt` (for soft delete), and `syncStatus`.
3. **Media Separation:** Media binaries (photos, videos, diary clips, body-progress photos) are stored separately from record metadata so queries stay fast and original files remain intact.
4. **Module Isolation with Shared Primitives:** Each life-tracking domain lives in `src/modules/<name>` while sharing `src/components`, `src/db`, `src/types`, and `src/utils`.
