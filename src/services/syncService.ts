import { db } from '@/db/database';
import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabaseClient';
import { nowIsoUtc } from '@/utils/date';

export type GlobalSyncState = 'unconfigured' | 'offline' | 'synced' | 'syncing' | 'failed';

export interface SyncOverview {
  configured: boolean;
  state: GlobalSyncState;
  pendingCount: number;
  failedCount: number;
  lastSuccessfulSync: string | null;
  userEmail: string | null;
}

const LAST_SYNC_KEY = 'last_successful_sync';

export async function getSyncOverview(): Promise<SyncOverview> {
  const configured = isSupabaseConfigured();
  const queueItems = await db.syncQueue.toArray();
  const failedCount = queueItems.filter((i) => Boolean(i.lastError)).length;
  const pendingCount = queueItems.length;
  const lastSyncSetting = await db.settings.get(LAST_SYNC_KEY);
  const lastSuccessfulSync =
    typeof lastSyncSetting?.value === 'string' ? lastSyncSetting.value : null;

  let userEmail: string | null = null;
  if (configured) {
    const client = getSupabaseClient();
    if (client) {
      const { data } = await client.auth.getUser();
      userEmail = data.user?.email ?? null;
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
  };
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOutAccount(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

/**
 * Synchronises pending local records to Supabase `user_records` table.
 * Preserves local records if offline or if remote fails.
 * Uses updatedAt comparison so newer remote edits are flagged rather than silently overwritten.
 */
export async function runSynchronisation(): Promise<{
  pushed: number;
  failed: number;
  conflicts: number;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { pushed: 0, failed: 0, conflicts: 0 };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { pushed: 0, failed: 0, conflicts: 0 };
  }

  const { data: userData } = await client.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) {
    throw new Error('Sign in required before synchronising to cloud.');
  }

  const items = await db.syncQueue.toArray();
  let pushed = 0;
  let failed = 0;
  let conflicts = 0;

  for (const item of items) {
    try {
      const localRecord = await db.table(item.table).get(item.recordId);

      // Check remote version for conflict detection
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
        const { error: upsertErr } = await client.from('user_records').upsert(
          {
            user_id: userId,
            table_name: item.table,
            record_id: item.recordId,
            payload: localRecord,
            updated_at: localRecord.updatedAt ?? item.updatedAt,
          },
          { onConflict: 'user_id,table_name,record_id' }
        );
        if (upsertErr) throw upsertErr;

        await db.table(item.table).update(item.recordId, { syncStatus: 'synced' });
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

  if (failed === 0 && conflicts === 0) {
    await db.settings.put({
      key: LAST_SYNC_KEY,
      value: nowIsoUtc(),
      updatedAt: nowIsoUtc(),
    });
  }

  return { pushed, failed, conflicts };
}
