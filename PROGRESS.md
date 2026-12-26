# 2K27 — Project Progress

**Project:** 2K27 — Personal Life Archive PWA  
**Repository:** `c:\Users\kamat\Desktop\2027`  
**Branch / HEAD:** `main` at `1abf095` (`feat: implement 2K27 personal life-tracking PWA (Phases 1-7)`)  
**Current Phase:** Phase 5 — Offline-First PWA & Production Infrastructure (Complete locally) → Advancing to Phase 6  
**Phase 1 Status:** **COMPLETED** (`a7e5353`)  
**Phase 2 Status:** **COMPLETED** (`957137b`)  
**Phase 3 Status:** **COMPLETED** (`dfbd6c0`)  
**Phase 4 Status:** **COMPLETED (locally)** (`78506c4`)  
**Phase 5 Status:** **COMPLETED (locally)** (PWA 192/512 PNG icons, `sw.js` v2, `netlify.toml` cache headers, `startAutoSync` exponential backoff, 27/27 Vitest tests passing; live Netlify HTTPS deployment `P5-DEP-001` BLOCKED on missing Netlify CLI/credentials)

---

## Actual Application Architecture Summary

- **Frontend:** React `19.0.0`, TypeScript `~5.7.2` (`strict: true`), Vite `6.0.6`, `react-router-dom` `7.1.1`, `lucide-react` `0.469.0`, Vanilla CSS with centralized design tokens (`src/design-system/tokens.css`).
- **Local Persistence:** IndexedDB via Dexie `4.4.7` (`TwoK27Database` in `src/db/database.ts`, v2 schema, 23 tables) with transactional repository helpers (`src/db/repository.ts`) and separate Blob media storage (`mediaBlobs`).
- **Cloud Integration (Partial):** `@supabase/supabase-js` `2.121.0` (`src/services/supabaseClient.ts`, `syncService.ts`), currently supporting optional email/password sign-in and manual queue push only.
- **PWA / Hosting:** `public/manifest.webmanifest`, `public/sw.js`, and `netlify.toml` SPA fallback.

---

## Module Status Overview

### Substantially Implemented (Local-First Logic Verified; Live Browser UI Unverified)
- **Fitness** (`src/modules/fitness/`): Workouts, Body Progress (Jan 1 baseline + photos + comparisons), Sleep (midnight-crossing), Targets, Derived PRs, Dashboard. (`phase4.test.ts`: 2/2 passed)
- **Finance** (`src/modules/finance/`): Accounts, Transactions, Transfers (excluded from income/expense summaries), Recurring rules, Category breakdowns. (`phase5.test.ts`: passed; note: currency hardcoded to `INR`)
- **Goals & Bucket List** (`src/modules/goals/`): Multi-year Annual Goals and 100-slot Bucket List with media. (`phase5.test.ts`: passed)
- **Places** (`src/modules/places/`): Manual places and multi-visit history with media. (`phase5.test.ts`: passed)

### Partially Implemented
- **Home Dashboard** (`src/modules/home/`): Customisable desktop/mobile widgets, 365-day weighted heatmap, monthly challenges (`phase6.test.ts`: 2/2 passed; live browser UI unverified).
- **Daily Life** (`src/modules/daily-life/`): Check-ins, Activities + Timer, Tasks, Habits, Daily Summary (missing Fitness workouts/sleep in Daily Summary; monthly task recurrence uses fixed 30 days; `phase3.test.tsx` Morning Check-in test failing on lazy-load timeout).
- **Moments** (`src/modules/moments/`): Feed, Chapters, Diary, Favourites, camera/gallery capture (`phase3.test.tsx` text Moment test passes; photo/video browser & real-device capture unverified).
- **Timeline** (`src/modules/timeline/`): Day/Month/Year views implemented, but lacks deep-links back to source modules.
- **Settings, Auth, Sync & Backup** (`src/modules/settings/`, `src/services/`): Theme, Recycle Bin, and JSON+media backup/restore work locally. Auth lacks registration/password reset; Cloud Sync lacks pull/download, media binary sync, SQL/RLS migrations, and auto-retry.
- **PWA** (`public/manifest.webmanifest`, `public/sw.js`): Shell precaching exists, but lacks PNG icons (`192x192`, `512x512`) and live HTTPS verification.

### Deferred / Missing
- **Entertainment:** Deferred to Priority 3 in `docs/MVP_SCOPE.md` (`"Entertainment"` exists only as a category string).

---

## Current Baseline Verification Results (2026-12-26)

- `npm run typecheck`: **PASS** (exit 0)
- `npm run lint`: **PASS** (exit 0; 0 errors, 2 `react-refresh/only-export-components` warnings)
- `npm run build`: **PASS** (exit 0; `dist/` generated)
- `npm test` (`vitest run`): **FAIL** (exit 1; **12/14 passed, 2 failed** in `phase1.test.tsx` and `phase3.test.tsx` due to `React.lazy` Suspense exceeding 1000ms `findBy*` timeout)
- **Live Browser / Playwright Verification:** **BLOCKED** (Playwright absent from repo; Chrome DevTools remote debugging unavailable on host)

---

## Known Blockers

1. **Test Suite Failure (`P3-QA-001`):** 2/14 Vitest tests fail on lazy-loaded route timeouts.
2. **Browser Verification Blocker:** Chrome `DevToolsActivePort` unavailable; live UI & responsive checks require Chrome remote debugging or Playwright.
3. **Supabase Provisioning:** No Supabase URL/anon key or SQL/RLS migrations exist in the project.
4. **Physical Device & Hosting:** Real-device camera/PWA install and Netlify HTTPS deployment require owner action.

---

## Authoritative Phase 1 Deliverables

- Audit Report: [`docs/PHASE_1_AUDIT_REPORT.md`](docs/PHASE_1_AUDIT_REPORT.md)
- Master Implementation Task List: [`docs/PHASE_1_MASTER_TASK_LIST.md`](docs/PHASE_1_MASTER_TASK_LIST.md)

---

## Next Recommended Action

Await explicit user instruction to begin **Phase 2** (starting with `P3-QA-001` test reliability fix or Phase 2 feature completions in `docs/PHASE_1_MASTER_TASK_LIST.md`).
