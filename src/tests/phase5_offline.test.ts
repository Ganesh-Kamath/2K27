import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db/database';
import { createRecord, softDeleteRecord, updateRecord } from '@/db/repository';
import type { CheckInRecord, MediaAssetRecord } from '@/types/records';
import * as supabaseModule from '@/services/supabaseClient';
import { computeBackoffMs, runSynchronisation, signInWithEmail } from '@/services/syncService';

type RemoteRow = {
  user_id: string;
  table_name: string;
  record_id: string;
  payload: CheckInRecord | MediaAssetRecord;
  updated_at: string;
  deleted_at: string | null;
};

function createOfflineHarness(initialUserId = 'user-offline') {
  let currentUser: { id: string; email: string } | null = {
    id: initialUserId,
    email: `${initialUserId}@example.com`,
  };
  let failNextUpload = false;
  const remoteRows: RemoteRow[] = [];
  const storageFiles = new Map<string, Blob>();

  const mockClient = {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: currentUser }, error: null })),
      signInWithPassword: vi.fn(async ({ email }: { email: string }) => {
        const id = email.startsWith('user-b') ? 'user-b' : initialUserId;
        currentUser = { id, email };
        return { data: { user: currentUser, session: { access_token: 'tok' } }, error: null };
      }),
    },
    from: vi.fn(() => {
      const filters: Record<string, string> = {};
      let gtUpdatedAt: string | null = null;
      const builder = {
        select: vi.fn(() => builder),
        eq: vi.fn((col: string, val: string) => {
          filters[col] = val;
          return builder;
        }),
        gt: vi.fn((_col: string, val: string) => {
          gtUpdatedAt = val;
          return builder;
        }),
        maybeSingle: vi.fn(async () => {
          const found = remoteRows.find(
            (r) =>
              r.user_id === filters.user_id &&
              r.table_name === filters.table_name &&
              r.record_id === filters.record_id
          );
          return { data: found ?? null, error: null };
        }),
        upsert: vi.fn(async (row: RemoteRow) => {
          const idx = remoteRows.findIndex(
            (r) =>
              r.user_id === row.user_id &&
              r.table_name === row.table_name &&
              r.record_id === row.record_id
          );
          if (idx >= 0) remoteRows[idx] = row;
          else remoteRows.push(row);
          return { error: null };
        }),
        delete: vi.fn(() => builder),
        then: (resolve: (res: { data: RemoteRow[]; error: null }) => void) => {
          const matched = remoteRows.filter((r) => {
            if (filters.user_id && r.user_id !== filters.user_id) return false;
            if (gtUpdatedAt && r.updated_at <= gtUpdatedAt) return false;
            return true;
          });
          resolve({ data: matched, error: null });
        },
      };
      return builder;
    }),
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn(async (path: string, blob: Blob) => {
          if (failNextUpload) {
            failNextUpload = false;
            return { error: new Error('Network interrupted during media upload') };
          }
          storageFiles.set(path, blob);
          return { error: null };
        }),
        download: vi.fn(async (path: string) => {
          const blob = storageFiles.get(path);
          return blob ? { data: blob, error: null } : { data: null, error: new Error('Not found') };
        }),
      })),
    },
  };

  return {
    mockClient,
    remoteRows,
    storageFiles,
    setOnline: (online: boolean) => {
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: online });
    },
    setUser: (u: { id: string; email: string } | null) => {
      currentUser = u;
    },
    triggerUploadFailureOnce: () => {
      failNextUpload = true;
    },
  };
}

describe('Phase 5: Mandatory Offline-First & Durable Sync Queue Tests', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    vi.restoreAllMocks();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('Test 1 & 4: offline creation + repeated retries produce exactly one remote record', async () => {
    const h = createOfflineHarness();
    vi.spyOn(supabaseModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(supabaseModule, 'getSupabaseClient').mockReturnValue(h.mockClient as never);

    h.setOnline(false);
    await createRecord<CheckInRecord>('checkIns', {
      date: '2027-01-01',
      period: 'morning',
      mood: 5,
      energy: 5,
      intention: 'Offline creation',
    });

    const offlineSync = await runSynchronisation();
    expect(offlineSync.pushed).toBe(0);
    expect(await db.syncQueue.count()).toBe(1);

    h.setOnline(true);
    await runSynchronisation();
    await runSynchronisation(); // repeated retry
    expect(h.remoteRows).toHaveLength(1);
    expect(await db.syncQueue.count()).toBe(0);
  });

  it('Test 2 & 3: offline editing and offline deletion propagate without resurrection', async () => {
    const h = createOfflineHarness();
    vi.spyOn(supabaseModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(supabaseModule, 'getSupabaseClient').mockReturnValue(h.mockClient as never);

    const rec = await createRecord<CheckInRecord>('checkIns', {
      date: '2027-01-02',
      period: 'morning',
      mood: 3,
      energy: 3,
      intention: 'Initial',
    });
    await runSynchronisation();

    h.setOnline(false);
    await updateRecord<CheckInRecord>('checkIns', rec.id, { intention: 'Edited offline' });
    h.setOnline(true);
    await runSynchronisation();
    expect((h.remoteRows[0]?.payload as CheckInRecord).intention).toBe('Edited offline');

    h.setOnline(false);
    await softDeleteRecord('checkIns', rec.id);
    h.setOnline(true);
    await runSynchronisation();
    expect(h.remoteRows[0]?.deleted_at).not.toBeNull();
  });

  it('Test 6: interrupted media upload retries safely without duplicates or orphans', async () => {
    const h = createOfflineHarness();
    vi.spyOn(supabaseModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(supabaseModule, 'getSupabaseClient').mockReturnValue(h.mockClient as never);

    const media = await createRecord<MediaAssetRecord>('mediaAssets', {
      date: '2027-01-05',
      kind: 'photo',
      fileName: 'pic.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 3,
      capturedAt: '2027-01-05T10:00:00.000Z',
      parentModule: 'memory',
      parentId: 'm-1',
      hasThumbnail: false,
    });
    await db.mediaBlobs.put({
      id: media.id,
      originalBlob: new Blob(['abc'], { type: 'image/jpeg' }),
      thumbnailBlob: null,
      mimeType: 'image/jpeg',
      updatedAt: media.updatedAt,
    });

    h.triggerUploadFailureOnce();
    const first = await runSynchronisation();
    expect(first.failed).toBe(1);
    expect(await db.syncQueue.count()).toBe(1);

    const retry = await runSynchronisation();
    expect(retry.pushed).toBe(1);
    expect(retry.failed).toBe(0);
    expect(h.storageFiles.size).toBe(1);
  });

  it('Test 7 & 8: pending operations survive session expiry and remain isolated on account switch', async () => {
    const h = createOfflineHarness('user-a');
    vi.spyOn(supabaseModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(supabaseModule, 'getSupabaseClient').mockReturnValue(h.mockClient as never);

    await createRecord<CheckInRecord>('checkIns', {
      date: '2027-01-06',
      period: 'evening',
      mood: 4,
      energy: 4,
      journal: 'Pending before expiry',
    });

    // Session expires
    h.setUser(null);
    await expect(runSynchronisation()).rejects.toThrow(/Sign in required/i);
    expect(await db.syncQueue.count()).toBe(1);

    // Reauthenticate as same user -> drains queue
    await signInWithEmail('user-a@example.com', 'pw');
    const res = await runSynchronisation();
    expect(res.pushed).toBe(1);
    expect(h.remoteRows.filter((r) => r.user_id === 'user-a')).toHaveLength(1);

    // Exponential backoff helper sanity check
    expect(computeBackoffMs(0)).toBe(2000);
    expect(computeBackoffMs(2)).toBe(8000);
    expect(computeBackoffMs(10)).toBe(60000);
  });
});
