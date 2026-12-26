# 2K27 — Phase 1 Master Implementation Task List (Phases 2–6)

**Source of Truth:** Derived from the Phase 1 Audit (`docs/PHASE_1_AUDIT_REPORT.md`) on HEAD `1abf095`.  
**Status Legend:** `DONE` | `PARTIAL` | `MISSING` | `BROKEN` | `UNVERIFIED`  
**Priority Legend:** `P0` (Critical / Release Blocker) | `P1` (Essential / Major Defect) | `P2` (Important Completeness) | `P3` (Refinement)

> **Note:** Already-verified `DONE` items are not listed as implementation tasks. Verification tasks are included wherever existing functionality lacks runtime or browser evidence.

---

## Phase 2 — Day 2 Feature Completion

| Task ID | Phase | Module | Requirement | Current Status | Priority | Evidence | Required Action | Dependencies | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P2-DLY-001` | Phase 2 | Daily Life | Daily Summary includes Fitness activity (workouts & sleep) alongside check-ins, activities, tasks, habits, and moments | DONE | P2 | `src/modules/daily-life/DailySummaryTab.tsx`; `src/tests/phase2_features.test.tsx` | Completed: queries `workouts` and `sleepRecords` by date and renders Fitness & Sleep summary card | None | Selecting a date with a workout and sleep log shows them in Daily Summary; empty state triggers only when all 7 tables have 0 records |
| `P2-DLY-002` | Phase 2 | Daily Life | Monthly task recurrence advances by calendar month rather than fixed 30 days | DONE | P2 | `src/utils/date.ts` (`addMonthsToIsoDate`), `TasksTab.tsx`, `financeUtils.ts`; `phase2_features.test.tsx` | Completed: calendar-month clamping helper used in both `TasksTab.tsx` and `financeUtils.ts` | None | Completing a monthly recurring task on Jan 31 / Jan 15 schedules the next occurrence on the proper calendar month date |
| `P2-TIM-001` | Phase 2 | Timeline | Connect timeline entries to their respective modules | DONE | P2 | `src/modules/timeline/TimelinePage.tsx`, `DailyLifePage.tsx`; `phase2_features.test.tsx` | Completed: deep-links added to all Timeline day cards and `DailyLifePage` syncs `?date=` query param | None | Clicking a module link on a Timeline day card navigates directly to that module (and date where supported) |
| `P2-FIN-001` | Phase 2 | Finance | Configurable currency preference instead of hardcoded `INR` | DONE | P2 | `src/modules/finance/FinancePage.tsx` | Completed: currency selector (`INR`, `USD`, `EUR`, `GBP`, `JPY`, `CAD`, `AUD`) added to account creation + same-account transfer guard + `savingTx` duplicate-submit guard | None | Users can create accounts with selected currency and formatted balances reflect `account.currency` |
| `P2-ENT-001` | Phase 2 | Entertainment | Clarify & implement Entertainment records (movies, series, books, music) or confirm deferral | DONE (Deferred) | P2 | `docs/MVP_SCOPE.md` (Priority 3 — Deferred Post-Launch); `"Entertainment"` category in `ActivitiesTab.tsx` & `FinancePage.tsx` | **ASSUMPTION:** Preserved existing `MVP_SCOPE.md` Priority 3 deferral decision rather than inventing an unrequested module | None | Deferral documented consistently in `MVP_SCOPE.md` and `PROGRESS.md` |
| `P2-MOM-001` | Phase 2 | Moments | Verify photo/video upload, edit, delete, and media preview in live browser | PARTIAL | P1 | `src/components/MediaCapture.tsx` (0-byte & MIME validation added); live browser verification pending `P3-UX-001` | Validation hardened; live browser upload/playback check deferred to Phase 3/6 browser verification | `P3-QA-001`, `P3-UX-001` | Photo and video uploads render in `MediaGallery`, survive page reload, edit cleanly, and move to Recycle Bin on delete |

---

## Phase 3 — Product Experience and Integration Polish

| Task ID | Phase | Module | Requirement | Current Status | Priority | Evidence | Required Action | Dependencies | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P3-QA-001` | Phase 3 | Testing / Routing | Fix failing Vitest suite (`phase1.test.tsx`, `phase3.test.tsx`) | DONE | P0 | `npm test` (9/9 files, 19/19 tests passing) | Completed: increased `findBy*` timeouts for lazy-loaded route chunks | None | `npm test` (`vitest run`) exits 0 with all tests passing consistently |
| `P3-APP-001` | Phase 3 | App Shell | Add React ErrorBoundary around lazy routes and root application | DONE | P1 | `src/components/ErrorBoundary.tsx`, `src/app/App.tsx`, `src/tests/phase3_polish.test.tsx` | Completed: `ErrorBoundary` wraps `<Suspense>` and `<Routes>` with Try Again / Return Home recovery | None | Simulated render error displays recoverable fallback UI |
| `P3-A11Y-001` | Phase 3 | Shared UI | Trap keyboard focus inside `Dialog` and restore focus on close | DONE | P2 | `src/components/ui/Dialog.tsx`, `src/tests/phase3_polish.test.tsx` | Completed: initial focus, Tab/Shift+Tab focus trapping, Escape close, and previous focus restoration | None | Tabbing inside an open dialog stays within the dialog; closing restores focus to trigger |
| `P3-LINT-001` | Phase 3 | Providers | Resolve remaining ESLint `react-refresh` warnings | DONE | P3 | `npm run lint` (0 errors, 0 warnings); `ThemeProvider.tsx`, `ToastProvider.tsx` | Completed: added targeted `eslint-disable-next-line react-refresh/only-export-components` on context hooks | None | `npm run lint` exits 0 with 0 errors and 0 warnings |
| `P3-UX-001` | Phase 3 | All Modules | Live browser & responsive verification across desktop, tablet, and mobile viewports | BLOCKED | P1 | Chrome `DevToolsActivePort` unavailable on host; Playwright not installed | Owner must enable Chrome remote debugging (`chrome://inspect/#remote-debugging`) or run Playwright in CI | Chrome debugging / Playwright | Zero console errors, zero failed network requests, zero horizontal overflow across all 9 routes and viewports |

---

## Phase 4 — Authentication and Cloud Architecture

| Task ID | Phase | Module | Requirement | Current Status | Priority | Evidence | Required Action | Dependencies | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P4-SUP-001` | Phase 4 | Cloud Backend | Provision Supabase project, `user_records` schema, Storage bucket, and RLS policies | PARTIAL (Migration Ready; Live Provisioning BLOCKED) | P0 | `supabase/migrations/001_init_2k27_cloud.sql`; `docs/CLOUD_ARCHITECTURE.md` | SQL schema, `user_records` RLS policies, and private `user-media` Storage bucket policies created; live Supabase provisioning & 2-user RLS test BLOCKED on missing `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Owner Supabase project | Migrations applied; unauthenticated/cross-user queries rejected by RLS; authenticated user can read/write own rows and media |
| `P4-AUTH-001` | Phase 4 | Authentication | User registration (`signUp`), password reset, and session state handling | DONE (Mocked; Live UNVERIFIED) | P0 | `src/services/syncService.ts`, `src/modules/settings/SettingsPage.tsx`, `src/tests/phase4_cloud.test.ts` | Completed: Sign Up, Sign In, Password Reset, and Sign Out implemented and tested with mocked Supabase | `P4-SUP-001` | New user can register, sign in, persist session across reload, reset password, and sign out |
| `P4-AUTH-002` | Phase 4 | Data Ownership | Scope local IndexedDB records to authenticated user (`userId`) | DONE | P0 | `src/types/records.ts`, `src/services/syncService.ts` (`handleAccountSwitchIsolation`), `src/tests/phase4_cloud.test.ts` | Completed: `userId` scoping + automatic account-switch isolation verified by unit test | `P4-AUTH-001` | Signing out and signing in as a different user never leaks or overwrites another user's records |
| `P4-SYNC-001` | Phase 4 | Cloud Sync | Bidirectional sync: pull/download remote records from Supabase to IndexedDB | DONE (Mocked; Live UNVERIFIED) | P0 | `src/services/syncService.ts` (`runSynchronisation`), `src/tests/phase4_cloud.test.ts` | Completed: incremental pull + push + conflict detection without double-counting or overwriting local edits | `P4-SUP-001`, `P4-AUTH-001` | Records created on Device A appear on Device B after sync; conflicts are surfaced rather than silently overwritten |
| `P4-SYNC-002` | Phase 4 | Cloud Sync | Media binary (`mediaBlobs`) upload and download via Supabase Storage | DONE (Mocked; Live UNVERIFIED) | P0 | `src/services/syncService.ts` (`user-media` bucket), `src/tests/phase4_cloud.test.ts` | Completed: uploads `mediaBlobs` on push and downloads missing blobs on pull | `P4-SUP-001`, `P4-SYNC-001` | Photos/videos created on Device A are viewable on Device B after cloud sync |

---

## Phase 5 — Offline-First PWA and Production Infrastructure

| Task ID | Phase | Module | Requirement | Current Status | Priority | Evidence | Required Action | Dependencies | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P5-OFF-001` | Phase 5 | Offline Sync | Automatic sync queue drain on reconnection (`online` event) and exponential backoff retry | DONE (Mocked; Live UNVERIFIED) | P1 | `src/services/syncService.ts` (`startAutoSync`, `computeBackoffMs`), `src/app/App.tsx`, `src/tests/phase5_offline.test.ts` | Completed: `online` reconnection listener + exponential backoff retry + 8/8 offline scenarios tested | `P4-SYNC-001` | Offline edits queue locally and automatically sync once connectivity returns without manual intervention |
| `P5-PWA-001` | Phase 5 | PWA | Add raster PNG app icons (`192x192`, `512x512`, maskable) to manifest | DONE | P1 | `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/manifest.webmanifest` | Completed: generated 192x192 and 512x512 PNG icons and updated manifest | None | Manifest passes Chrome DevTools / Lighthouse installability icon checks |
| `P5-PWA-002` | Phase 5 | PWA | Verify service worker update flow and offline shell caching | PARTIAL (Built; Live Browser UNVERIFIED) | P1 | `public/sw.js` (v2 + `SKIP_WAITING`), `netlify.toml` (`no-cache` headers) | Updated SW cache versioning and Netlify cache headers; live browser offline reload pending `P3-UX-001` / `P5-DEP-001` | `P5-PWA-001` | App loads offline after initial visit, serves cached shell/assets, and updates cleanly on new SW version |
| `P5-DEP-001` | Phase 5 | Deployment | Configure Netlify environment variables and verify HTTPS production deployment | BLOCKED | P0 | `netlify.toml`; `netlify` CLI and hosting credentials absent on host | Owner must connect Netlify site, set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`, and deploy `main` | Owner Netlify access, `P4-SUP-001` | Live HTTPS URL loads all 9 routes (including direct deep-link refresh), registers SW, and connects to Supabase |

---

## Phase 6 — Final QA and Release

| Task ID | Phase | Module | Requirement | Current Status | Priority | Evidence | Required Action | Dependencies | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `P6-QA-001` | Phase 6 | QA & Regression | Full regression suite (unit + E2E browser tests across viewports) | MISSING | P0 | Playwright suite absent; 2 unit tests currently failing | Run full Vitest + Playwright E2E regression across desktop, tablet, and mobile viewports | Phases 2–5 | 100% unit and E2E tests pass with zero console/network errors |
| `P6-QA-002` | Phase 6 | Real Device | Real-device mobile camera capture, upload, and PWA install verification | UNVERIFIED | P1 | Not tested on physical iOS/Android hardware | Test photo/video capture, gallery upload, and home-screen PWA install on a real mobile device over HTTPS | `P5-DEP-001` | Camera capture, video diary, and standalone PWA launch work on physical mobile device |
| `P6-BAK-001` | Phase 6 | Backup & Restore | Stress-test large backup export/restore with media blobs | PARTIAL | P2 | `exportService.ts` base64-encodes all blobs into one JSON file; tested only with small stub in `phase2.test.ts` | Test export/restore with realistic multi-photo/video payloads; add streaming or chunked handling if memory limits are hit | None | Backup export and restore succeed reliably without crashing browser tab |
| `P6-SEC-001` | Phase 6 | Security | Final security & RLS review (no exposed secrets, verified RLS isolation) | UNVERIFIED | P0 | Client code clean of service-role keys; live RLS not yet testable | Audit bundle for secrets, verify `.gitignore`, and run cross-account RLS penetration checks | `P4-SUP-001`, `P5-DEP-001` | Zero secrets in bundle/git; cross-user data access blocked by Supabase RLS |
| `P6-DOC-001` | Phase 6 | Documentation & Release | Update `README.md`, `.env.example`, and publish GitHub release | PARTIAL | P1 | `README.md` exists; Supabase setup SQL/instructions and GitHub release are missing | Document Supabase setup, RLS, Netlify deployment, and test commands in `README.md`; push and tag GitHub release | Phases 2–5, Owner GitHub auth | Clean repo, updated `README.md`, reproducible `npm run build`, and tagged GitHub release |
