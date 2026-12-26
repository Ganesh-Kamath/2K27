# 2K27 — Cloud Architecture & Security Policy

## 1. Design Philosophy (Local-First + Optional Cloud Sync)

Per `ADR-004`, 2K27 writes all user data immediately to local IndexedDB (`TwoK27Database` via Dexie v4). Cloud synchronisation via Supabase is optional and layered on top of the local database.

- **ASSUMPTION (Local-First Access):** Because 2K27 must work 100% offline and without cloud credentials, the application routes remain accessible locally without a login wall. Cloud sync and user-scoped cloud storage are activated when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured and the user authenticates.

## 2. Cloud Database Schema (`supabase/migrations/001_init_2k27_cloud.sql`)

- **`public.user_records`**:
  - Composite Primary Key: `(user_id, table_name, record_id)`
  - Columns: `user_id uuid`, `table_name text`, `record_id text`, `payload jsonb`, `updated_at timestamptz`, `deleted_at timestamptz`
  - Index: `idx_user_records_user_updated` on `(user_id, updated_at)` for incremental pull queries.
- **Row-Level Security (RLS):**
  - Enabled on `public.user_records`.
  - Strict `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies enforcing `auth.uid() = user_id`.
- **Private Media Storage (`user-media` bucket):**
  - `public = false` (private bucket).
  - Object path convention: `${user_id}/${mediaAssetId}`.
  - Storage RLS policies enforce `(storage.foldername(name))[1] = auth.uid()::text` for all operations.

## 3. Bidirectional Synchronisation Engine (`src/services/syncService.ts`)

1. **Push Phase:**
   - Iterates `db.syncQueue` in order.
   - Verifies queue item `userId` (if present) matches the authenticated `userId` to prevent cross-account leakage.
   - Checks remote `updated_at` in `user_records`; if `remote.updated_at > local.updatedAt`, flags a conflict without overwriting either version.
   - Upserts `payload` to `user_records` (with `onConflict: 'user_id,table_name,record_id'`) or deletes if hard-deleted.
   - For `mediaAssets`, uploads the corresponding `db.mediaBlobs` binary to `user-media/${userId}/${recordId}`.
2. **Pull Phase:**
   - Queries `user_records` where `user_id = auth.uid()` and `updated_at > lastSuccessfulSync` (or all rows on initial sync).
   - If a record has a pending local edit in `db.syncQueue`, flags a conflict rather than silently discarding local edits.
   - Otherwise upserts into local Dexie table with `syncStatus: 'synced'`.
   - For pulled `mediaAssets`, downloads missing binaries from `user-media` into `db.mediaBlobs`.

## 4. Conflict Resolution Policy

- **Detection:** Timestamp comparison (`Date.parse(remote.updated_at) > Date.parse(local.updatedAt)`) when a record is dirty locally (`syncQueue`).
- **Preservation:** Local edits are **never silently discarded**. Conflicting items remain in `db.syncQueue` with `lastError` describing the conflict, allowing safe inspection or manual resolution.

## 5. Credential Security

- Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public anon key) are used in browser code.
- The Supabase `service_role` key must **never** appear in `src/`, `VITE_` environment variables, or client bundles.
