# 2K27 — Phase 1 Master Implementation Task List (Phases 2–6)

**Source of Truth:** Derived from the Phase 1 Audit (`docs/PHASE_1_AUDIT_REPORT.md`) on HEAD `1abf095`.  
**Status Legend:** `DONE` | `PARTIAL` | `MISSING` | `BROKEN` | `UNVERIFIED`  
**Priority Legend:** `P0` (Critical / Release Blocker) | `P1` (Essential / Major Defect) | `P2` (Important Completeness) | `P3` (Refinement)

> **Note:** Already-verified `DONE` items are not listed as implementation tasks. Verification tasks are included wherever existing functionality lacks runtime or browser evidence.

---

## Phase 2 — Day 2 Feature Completion

| Task ID | Phase | Module | Requirement | Current Status | Priority | Evidence | Required Action | Dependencies | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P2-DLY-001` | Phase 2 | Daily Life | Daily Summary includes Fitness activity (workouts & sleep) alongside check-ins, activities, tasks, habits, and moments | PARTIAL | P2 | `src/modules/daily-life/DailySummaryTab.tsx` queries `checkIns`, `activities`, `tasks`, `habitCompletions`, `memories`, omitting `workouts` and `sleepRecords` | Query `workouts` and `sleepRecords` by date in `DailySummaryTab.tsx` and render summary cards/counts | None | Selecting a date with a workout and sleep log shows them in Daily Summary; empty state triggers only when all 7 tables have 0 records |
| `P2-DLY-002` | Phase 2 | Daily Life | Monthly task recurrence advances by calendar month rather than fixed 30 days | BROKEN | P2 | `src/modules/daily-life/TasksTab.tsx:22` uses `addDaysToIsoDate(currentDue, 30)` for `'monthly'` | Replace 30-day offset with calendar-month helper (matching `advanceRecurringDate` in `financeUtils.ts`) | None | Completing a monthly recurring task on Jan 31 / Jan 15 schedules the next occurrence on the proper calendar month date |
| `P2-TIM-001` | Phase 2 | Timeline | Connect timeline entries to their respective modules | PARTIAL | P2 | `src/modules/timeline/TimelinePage.tsx` renders read-only cards for each day without navigation links | Add deep-links (e.g., `/daily-life?tab=check-ins&date=YYYY-MM-DD`, `/moments`, `/fitness`, `/finance`, `/places`) on Timeline cards | None | Clicking a module link on a Timeline day card navigates directly to that module (and date where supported) |
| `P2-FIN-001` | Phase 2 | Finance | Configurable currency preference instead of hardcoded `INR` | PARTIAL | P2 | `src/modules/finance/FinancePage.tsx:107,231` hardcodes `currency: 'INR'` on account creation | Add currency selector in account creation/Settings and respect `account.currency` in summaries | None | Users can create accounts or set default currency (e.g., INR, USD, EUR) and formatted totals reflect it |
| `P2-ENT-001` | Phase 2 | Entertainment | Clarify & implement Entertainment records (movies, series, books, music) or confirm deferral | MISSING | P2 | `docs/MVP_SCOPE.md` defers Movies/Series/Books/Music to Priority 3; `"Entertainment"` only exists as a category string in `ActivitiesTab.tsx` and `FinancePage.tsx` | Confirm with project owner whether Entertainment is required in Phase 2; if yes, design and implement `entertainmentRecords` table and `/entertainment` view | Owner decision | Either owner confirms Priority 3 deferral in writing, or `/entertainment` supports CRUD for movies/books/music/series |
| `P2-MOM-001` | Phase 2 | Moments | Verify photo/video upload, edit, delete, and media preview in live browser | UNVERIFIED | P1 | `src/modules/moments/MomentsPage.tsx` & `MediaCapture.tsx` exist; `phase3.test.tsx` only tests text Moment | Run browser verification for photo & video file upload, thumbnail/video playback, edit, and soft-delete | `P3-QA-001` | Photo and video uploads render in `MediaGallery`, survive page reload, edit cleanly, and move to Recycle Bin on delete |

---

## Phase 3 — Product Experience and Integration Polish

| Task ID | Phase | Module | Requirement | Current Status | Priority | Evidence | Required Action | Dependencies | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P3-QA-001` | Phase 3 | Testing / Routing | Fix failing Vitest suite (`phase1.test.tsx`, `phase3.test.tsx`) | BROKEN | P0 | `npm test` fails 2/14 tests due to `React.lazy` Suspense exceeding 1000ms `findBy*` timeout under parallel execution | Increase `findBy*` timeouts or preload lazy route chunks in test setup so all tests pass reliably | None | `npm test` (`vitest run`) exits 0 with 14/14 (or more) tests passing consistently across consecutive runs |
| `P3-APP-001` | Phase 3 | App Shell | Add React ErrorBoundary around lazy routes and root application | MISSING | P1 | `src/app/App.tsx` uses `<Suspense>` with no `ErrorBoundary` | Implement an `ErrorBoundary` component with a recovery/reload UI wrapping `<AppRoutes />` | None | Simulated render or chunk-load error displays a recoverable fallback UI instead of a blank screen |
| `P3-A11Y-001` | Phase 3 | Shared UI | Trap keyboard focus inside `Dialog` and restore focus on close | PARTIAL | P2 | `src/components/ui/Dialog.tsx` handles `Escape` and `aria-modal="true"` but has no focus trap | Add focus management (initial focus + Tab/Shift+Tab trap + restore trigger focus) to `Dialog.tsx` | None | Tabbing inside an open dialog stays within the dialog; closing restores focus to the triggering element |
| `P3-LINT-001` | Phase 3 | Providers | Resolve remaining ESLint `react-refresh` warnings | PARTIAL | P3 | `npm run lint` reports 2 warnings in `ThemeProvider.tsx:76` and `ToastProvider.tsx:73` | Move `useTheme` / `useToast` hooks or context helpers to separate files if desired for zero-warning lint | None | `npm run lint` exits 0 with 0 errors and 0 warnings |
| `P3-UX-001` | Phase 3 | All Modules | Live browser & responsive verification across desktop, tablet, and mobile viewports | UNVERIFIED | P1 | Browser verification was BLOCKED (Chrome DevTools remote debugging unavailable); Playwright absent | Enable Chrome debugging or add Playwright E2E suite; verify all 9 routes at desktop/tablet/mobile for console errors and overflow | Chrome debugging / Playwright | Zero console errors, zero failed network requests, zero horizontal overflow across all 9 routes and viewports |

---

## Phase 4 — Authentication and Cloud Architecture

| Task ID | Phase | Module | Requirement | Current Status | Priority | Evidence | Required Action | Dependencies | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P4-SUP-001` | Phase 4 | Cloud Backend | Provision Supabase project, `user_records` schema, Storage bucket, and RLS policies | MISSING | P0 | No SQL migrations or RLS policies exist in repository; `.env.example` has blank `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Create versioned SQL migration in `supabase/migrations/` for `user_records`, Storage bucket `user-media`, and strict `auth.uid() = user_id` RLS policies; owner provisions project | Owner Supabase project | Migrations applied; unauthenticated/cross-user queries rejected by RLS; authenticated user can read/write own rows and media |
| `P4-AUTH-001` | Phase 4 | Authentication | User registration (`signUp`), password reset, and session state handling | PARTIAL | P0 | `SettingsPage.tsx` & `syncService.ts` only implement `signInWithPassword` and `signOut` | Add Sign Up, Password Reset, and auth state listener (`onAuthStateChange`) in auth UI/service | `P4-SUP-001` | New user can register, sign in, persist session across reload, reset password, and sign out |
| `P4-AUTH-002` | Phase 4 | Data Ownership | Scope local IndexedDB records to authenticated user (`userId`) | MISSING | P0 | `src/types/records.ts` `BaseRecord` has no `userId`; `db.syncQueue` pushes local records to whichever user signs in | Add optional `userId` scoping and clear/isolate user-owned cloud data on account switch while preserving local-only mode | `P4-AUTH-001` | Signing out and signing in as a different user never leaks or overwrites another user's records |
| `P4-SYNC-001` | Phase 4 | Cloud Sync | Bidirectional sync: pull/download remote records from Supabase to IndexedDB | MISSING | P0 | `src/services/syncService.ts` only pushes `db.syncQueue` items; never queries remote records to pull | Implement incremental pull (`updated_at > lastSync`) into IndexedDB with conflict detection | `P4-SUP-001`, `P4-AUTH-001` | Records created on Device A appear on Device B after sync; conflicts are surfaced rather than silently overwritten |
| `P4-SYNC-002` | Phase 4 | Cloud Sync | Media binary (`mediaBlobs`) upload and download via Supabase Storage | MISSING | P0 | `syncService.ts` never reads `db.mediaBlobs` or calls `client.storage` | Upload `mediaBlobs` to Supabase Storage on sync and download missing blobs lazily/on-sync | `P4-SUP-001`, `P4-SYNC-001` | Photos/videos created on Device A are viewable on Device B after cloud sync |

---

## Phase 5 — Offline-First PWA and Production Infrastructure

| Task ID | Phase | Module | Requirement | Current Status | Priority | Evidence | Required Action | Dependencies | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P5-OFF-001` | Phase 5 | Offline Sync | Automatic sync queue drain on reconnection (`online` event) and exponential backoff retry | MISSING | P1 | `syncService.ts` only runs when user manually clicks "Sync Now" in `SettingsPage.tsx` | Add `online` listener and retry scheduler with backoff + max-attempt handling for `db.syncQueue` | `P4-SYNC-001` | Offline edits queue locally and automatically sync once connectivity returns without manual intervention |
| `P5-PWA-001` | Phase 5 | PWA | Add raster PNG app icons (`192x192`, `512x512`, maskable) to manifest | PARTIAL | P1 | `public/manifest.webmanifest` only lists `icon.svg` | Generate `192x192` and `512x512` PNG icons in `public/icons/` and reference them in `manifest.webmanifest` | None | Manifest passes Chrome DevTools / Lighthouse installability icon checks |
| `P5-PWA-002` | Phase 5 | PWA | Verify service worker update flow and offline shell caching | UNVERIFIED | P1 | `public/sw.js` exists and registers in `PROD`, but has not been verified in a browser | Test production build (`vite preview` / HTTPS) offline reload, asset caching, and SW update activation | `P5-PWA-001` | App loads offline after initial visit, serves cached shell/assets, and updates cleanly on new SW version |
| `P5-DEP-001` | Phase 5 | Deployment | Configure Netlify environment variables and verify HTTPS production deployment | UNVERIFIED | P0 | `netlify.toml` exists; no live deployment verified | Owner configures `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in Netlify and deploys `main` | Owner Netlify access, `P4-SUP-001` | Live HTTPS URL loads all 9 routes (including direct deep-link refresh), registers SW, and connects to Supabase |

---

## Phase 6 — Final QA and Release

| Task ID | Phase | Module | Requirement | Current Status | Priority | Evidence | Required Action | Dependencies | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P6-QA-001` | Phase 6 | QA & Regression | Full regression suite (unit + E2E browser tests across viewports) | MISSING | P0 | Playwright suite absent; 2 unit tests currently failing | Run full Vitest + Playwright E2E regression across desktop, tablet, and mobile viewports | Phases 2–5 | 100% unit and E2E tests pass with zero console/network errors |
| `P6-QA-002` | Phase 6 | Real Device | Real-device mobile camera capture, upload, and PWA install verification | UNVERIFIED | P1 | Not tested on physical iOS/Android hardware | Test photo/video capture, gallery upload, and home-screen PWA install on a real mobile device over HTTPS | `P5-DEP-001` | Camera capture, video diary, and standalone PWA launch work on physical mobile device |
| `P6-BAK-001` | Phase 6 | Backup & Restore | Stress-test large backup export/restore with media blobs | PARTIAL | P2 | `exportService.ts` base64-encodes all blobs into one JSON file; tested only with small stub in `phase2.test.ts` | Test export/restore with realistic multi-photo/video payloads; add streaming or chunked handling if memory limits are hit | None | Backup export and restore succeed reliably without crashing browser tab |
| `P6-SEC-001` | Phase 6 | Security | Final security & RLS review (no exposed secrets, verified RLS isolation) | UNVERIFIED | P0 | Client code clean of service-role keys; live RLS not yet testable | Audit bundle for secrets, verify `.gitignore`, and run cross-account RLS penetration checks | `P4-SUP-001`, `P5-DEP-001` | Zero secrets in bundle/git; cross-user data access blocked by Supabase RLS |
| `P6-DOC-001` | Phase 6 | Documentation & Release | Update `README.md`, `.env.example`, and publish GitHub release | PARTIAL | P1 | `README.md` exists; Supabase setup SQL/instructions and GitHub release are missing | Document Supabase setup, RLS, Netlify deployment, and test commands in `README.md`; push and tag GitHub release | Phases 2–5, Owner GitHub auth | Clean repo, updated `README.md`, reproducible `npm run build`, and tagged GitHub release |
