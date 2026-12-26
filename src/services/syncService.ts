import { db } from '@/db/database';
import { RECORD_TABLES, type RecordTableName } from '@/db/repository';
import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabaseClient';
import type { BaseRecord, MediaAssetRecord } from '@/types/records';
import { nowIsoUtc } from '@/utils/date';

export type GlobalSyncState = 'unconfigured' | 'offline' | 'synced' | 'syncing' | 'failed';

export interface SyncOverview {
  configured: boolean;
  state: GlobalSyncState;
  pendingCount: number;
  failedCount: number;
  lastSuccessfulSync: string | null;
  userEmail: string | null;
  userId: string | null;
}

const LAST_SYNC_KEY = 'last_successful_sync';
const ACTIVE_USER_KEY = 'active_cloud_user_id';
const MEDIA_BUCKET = 'user-media';

function isValidRecordTable(name: string): name is RecordTableName {
  return (RECORD_TABLES as readonly string[]).includes(name);
}

export async function getSyncOverview(): Promise<SyncOverview> {
  const configured = isSupabaseConfigured();
  const queueItems = await db.syncQueue.toArray();
  const failedCount = queueItems.filter((i) => Boolean(i.lastError)).length;
  const pendingCount = queueItems.length;
  const lastSyncSetting = await db.settings.get(LAST_SYNC_KEY);
  const lastSuccessfulSync =
    typeof lastSyncSetting?.value === 'string' ? lastSyncSetting.value : null;

  let userEmail: string | null = null;
  let userId: string | null = null;
  if (configured) {
    const client = getSupabaseClient();
    if (client) {
      const { data } = await client.auth.getUser();
      userEmail = data.user?.email ?? null;
      userId = data.user?.id ?? null;
    }
  }

  let state: GlobalSyncState = 'unconfigured';
  if (configured) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      state = 'offline';
    } else if (failedCount > 0) {
      state = 'failed';
    } else {
      state = 'synced';
    }
  }

  return {
    configured,
    state,
    pendingCount,
    failedCount,
    lastSuccessfulSync,
    userEmail,
    userId,
  };
}

async function handleAccountSwitchIsolation(nextUserId: string | undefined): Promise<void> {
  if (!nextUserId) return;
  const prevSetting = await db.settings.get(ACTIVE_USER_KEY);
  const prevUserId = typeof prevSetting?.value === 'string' ? prevSetting.value : null;

  if (prevUserId && prevUserId !== nextUserId) {
    // Isolate previous user's queued/synced cloud state so it is never pushed under another account.
    await db.transaction('rw', [...RECORD_TABLES.map((t) => db.table(t)), db.syncQueue, db.settings], async () => {
      const prevQueueIds = (await db.syncQueue.toArray())
        .filter((item) => item.userId === prevUserId)
        .map((item) => item.id);
      if (prevQueueIds.length > 0) {
        await db.syncQueue.bulkDelete(prevQueueIds);
      }
      for (const tableName of RECORD_TABLES) {
        const rows = await db.table<BaseRecord>(tableName).toArray();
        const toDelete = rows.filter((r) => r.userId === prevUserId).map((r) => r.id);
        if (toDelete.length > 0) {
          await db.table(tableName).bulkDelete(toDelete);
        }
      }
      await db.settings.delete(LAST_SYNC_KEY);
    });
  }

  await db.settings.put({
    key: ACTIVE_USER_KEY,
    value: nextUserId,
    updatedAt: nowIsoUtc(),
  });
}

export async function signUpWithEmail(
  email: string,
  password: string
): Promise<{ needsEmailConfirmation: boolean }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  if (data.user?.id && data.session) {
    await handleAccountSwitchIsolation(data.user.id);
  }
  return { needsEmailConfirmation: Boolean(data.user && !data.session) };
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await handleAccountSwitchIsolation(data.user?.id);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  const { error } = await client.auth.resetPasswordForEmail(email);
  if (error) throw error;
}

export async function signOutAccount(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

let syncInFlight: Promise<{
  pushed: number;
  pulled: number;
  failed: number;
  conflicts: number;
}> | null = null;

/**
 * Bidirectional synchronisation between local IndexedDB and Supabase `user_records` + `user-media`.
 * Preserves local records on conflict/offline and isolates queued operations per userId.
 */
export async function runSynchronisation(): Promise<{
  pushed: number;
  pulled: number;
  failed: number;
  conflicts: number;
}> {
  if (syncInFlight) return syncInFlight;

  syncInFlight = executeSynchronisation().finally(() => {
    syncInFlight = null;
  });
  return syncInFlight;
}

async function executeSynchronisation(): Promise<{
  pushed: number;
  pulled: number;
  failed: number;
  conflicts: number;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { pushed: 0, pulled: 0, failed: 0, conflicts: 0 };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { pushed: 0, pulled: 0, failed: 0, conflicts: 0 };
  }

  const { data: userData } = await client.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) {
    throw new Error('Sign in required before synchronising to cloud.');
  }

  await handleAccountSwitchIsolation(userId);

  const items = await db.syncQueue.toArray();
  let pushed = 0;
  let pulled = 0;
  let failed = 0;
  let conflicts = 0;
  const pushedConflictKeys = new Set<string>();

  // 1. Push pending local changes
  for (const item of items) {
    if (item.userId && item.userId !== userId) {
      failed += 1;
      await db.syncQueue.update(item.id, {
        attempts: item.attempts + 1,
        lastError: 'Account mismatch: pending item belongs to a different user.',
      });
      continue;
    }

    if (!isValidRecordTable(item.table)) {
      await db.syncQueue.delete(item.id);
      continue;
    }

    try {
      const localRecord = await db.table<BaseRecord>(item.table).get(item.recordId);

      const { data: remoteRow, error: fetchError } = await client
        .from('user_records')
        .select('updated_at')
        .eq('user_id', userId)
        .eq('table_name', item.table)
        .eq('record_id', item.recordId)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (
        remoteRow?.updated_at &&
        localRecord?.updatedAt &&
        Date.parse(remoteRow.updated_at) > Date.parse(localRecord.updatedAt)
      ) {
        conflicts += 1;
        pushedConflictKeys.add(`${item.table}:${item.recordId}`);
        await db.syncQueue.update(item.id, {
          attempts: item.attempts + 1,
          lastError: 'Conflict: remote record is newer than local version.',
        });
        continue;
      }

      if (item.operation === 'delete' && !localRecord) {
        const { error: delErr } = await client
          .from('user_records')
          .delete()
          .eq('user_id', userId)
          .eq('table_name', item.table)
          .eq('record_id', item.recordId);
        if (delErr) throw delErr;
      } else if (localRecord) {
        const scopedRecord: BaseRecord = { ...localRecord, userId };

        if (item.table === 'mediaAssets' && localRecord.deletedAt === null) {
          const blobRecord = await db.mediaBlobs.get(item.recordId);
          if (blobRecord?.originalBlob) {
            const storagePath = `${userId}/${item.recordId}`;
            const { error: uploadErr } = await client.storage
              .from(MEDIA_BUCKET)
              .upload(storagePath, blobRecord.originalBlob, {
                upsert: true,
                contentType: blobRecord.mimeType || 'application/octet-stream',
              });
            if (uploadErr) throw uploadErr;
          }
        }

        const { error: upsertErr } = await client.from('user_records').upsert(
          {
            user_id: userId,
            table_name: item.table,
            record_id: item.recordId,
            payload: scopedRecord,
            updated_at: scopedRecord.updatedAt ?? item.updatedAt,
            deleted_at: scopedRecord.deletedAt,
          },
          { onConflict: 'user_id,table_name,record_id' }
        );
        if (upsertErr) throw upsertErr;

        await db.table(item.table).update(item.recordId, {
          userId,
          syncStatus: 'synced',
        });
      }

      await db.syncQueue.delete(item.id);
      pushed += 1;
    } catch (err) {
      failed += 1;
      const message = err instanceof Error ? err.message : 'Unknown sync error';
      await db.syncQueue.update(item.id, {
        attempts: item.attempts + 1,
        lastError: message,
      });
    }
  }

  // 2. Pull remote changes since last successful sync
  const lastSyncSetting = await db.settings.get(LAST_SYNC_KEY);
  const lastSyncIso = typeof lastSyncSetting?.value === 'string' ? lastSyncSetting.value : null;

  let pullQuery = client
    .from('user_records')
    .select('table_name, record_id, payload, updated_at')
    .eq('user_id', userId);

  if (lastSyncIso) {
    pullQuery = pullQuery.gt('updated_at', lastSyncIso);
  }

  const { data: remoteRows, error: pullErr } = await pullQuery;
  if (pullErr) {
    failed += 1;
  } else if (Array.isArray(remoteRows)) {
    const remainingQueue = await db.syncQueue.toArray();
    const dirtyKeys = new Set(remainingQueue.map((q) => `${q.table}:${q.recordId}`));

    for (const row of remoteRows) {
      const tableName = row.table_name as string;
      const recordId = row.record_id as string;
      if (!isValidRecordTable(tableName) || !row.payload) continue;

      if (dirtyKeys.has(`${tableName}:${recordId}`)) {
        if (!pushedConflictKeys.has(`${tableName}:${recordId}`)) {
          conflicts += 1;
        }
        continue;
      }

      const remotePayload = row.payload as BaseRecord;
      const localExisting = await db.table<BaseRecord>(tableName).get(recordId);
      if (
        !localExisting ||
        Date.parse(remotePayload.updatedAt) >= Date.parse(localExisting.updatedAt)
      ) {
        await db.table<BaseRecord>(tableName).put({
          ...remotePayload,
          userId,
          syncStatus: 'synced',
        });

        if (tableName === 'mediaAssets' && remotePayload.deletedAt === null) {
          const existingBlob = await db.mediaBlobs.get(recordId);
          if (!existingBlob) {
            const { data: downloadedBlob, error: dlErr } = await client.storage
              .from(MEDIA_BUCKET)
              .download(`${userId}/${recordId}`);
            if (!dlErr && downloadedBlob) {
              const asset = remotePayload as MediaAssetRecord;
              await db.mediaBlobs.put({
                id: recordId,
                originalBlob: downloadedBlob,
                thumbnailBlob: null,
                mimeType: asset.mimeType || downloadedBlob.type || 'application/octet-stream',
                updatedAt: asset.updatedAt,
              });
            }
          }
        }
        pulled += 1;
      }
    }
  }

  if (failed === 0 && conflicts === 0) {
    const syncTime = nowIsoUtc();
    await db.settings.put({
      key: LAST_SYNC_KEY,
      value: syncTime,
      updatedAt: syncTime,
    });
  }

  return { pushed, pulled, failed, conflicts };
}

export function computeBackoffMs(attempt: number, baseMs = 2000, maxMs = 60000): number {
  const exp = Math.min(maxMs, baseMs * Math.pow(2, Math.max(0, attempt)));
  return exp;
}

/**
 * Registers online reconnection and visibility listeners to drain pending syncQueue
 * items automatically with exponential backoff on transient failures.
 */
export function startAutoSync(maxRetries = 4): () => void {
  if (typeof window === 'undefined') return () => {};
  let retryAttempt = 0;
  let retryTimer: number | null = null;

  const clearRetry = () => {
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
  };

  const attemptSync = async () => {
    clearRetry();
    if (!isSupabaseConfigured()) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    try {
      const overview = await getSyncOverview();
      if (!overview.userId) return;
      const result = await runSynchronisation();
      if (result.failed > 0 && retryAttempt < maxRetries) {
        const delay = computeBackoffMs(retryAttempt);
        retryAttempt += 1;
        retryTimer = window.setTimeout(() => {
          void attemptSync();
        }, delay);
      } else {
        retryAttempt = 0;
      }
    } catch {
      if (retryAttempt < maxRetries) {
        const delay = computeBackoffMs(retryAttempt);
        retryAttempt += 1;
        retryTimer = window.setTimeout(() => {
          void attemptSync();
        }, delay);
      }
    }
  };

  const onOnline = () => {
    retryAttempt = 0;
    void attemptSync();
  };

  window.addEventListener('online', onOnline);
  return () => {
    clearRetry();
    window.removeEventListener('online', onOnline);
  };
}
