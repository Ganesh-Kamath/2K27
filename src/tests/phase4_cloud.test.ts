import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db/database';
import { createRecord, listActiveRecords, updateRecord } from '@/db/repository';
import type { CheckInRecord, MediaAssetRecord } from '@/types/records';
import * as supabaseModule from '@/services/supabaseClient';
import {
  runSynchronisation,
  sendPasswordReset,
  signInWithEmail,
  signOutAccount,
  signUpWithEmail,
} from '@/services/syncService';

type RemoteRow = {
  user_id: string;
  table_name: string;
  record_id: string;
  payload: unknown;
  updated_at: string;
  deleted_at: string | null;
};

function createMockSupabase(initialUserId = 'user-a') {
  let currentUser: { id: string; email: string } | null = {
    id: initialUserId,
    email: `${initialUserId}@example.com`,
  };
  const remoteRows: RemoteRow[] = [];
  const storageFiles = new Map<string, Blob>();

  const mockClient = {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: currentUser }, error: null })),
      signUp: vi.fn(async ({ email }: { email: string }) => ({
        data: { user: { id: 'user-new', email }, session: { access_token: 'tok' } },
        error: null,
      })),
      signInWithPassword: vi.fn(async ({ email }: { email: string }) => {
        const id = email.startsWith('user-b') ? 'user-b' : 'user-a';
        currentUser = { id, email };
        return { data: { user: currentUser, session: { access_token: 'tok' } }, error: null };
      }),
      resetPasswordForEmail: vi.fn(async () => ({ data: {}, error: null })),
      signOut: vi.fn(async () => {
        currentUser = null;
        return { error: null };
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

  return { mockClient, remoteRows, storageFiles, setUser: (u: { id: string; email: string } | null) => { currentUser = u; } };
}

describe('Phase 4: Authentication, Bidirectional Sync, Media & Account Isolation', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    vi.restoreAllMocks();
  });

  it('supports sign-up, sign-in, password reset, and sign-out', async () => {
    const { mockClient } = createMockSupabase();
    vi.spyOn(supabaseModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(supabaseModule, 'getSupabaseClient').mockReturnValue(mockClient as never);

    const signUpRes = await signUpWithEmail('new@example.com', 'password123');
    expect(signUpRes.needsEmailConfirmation).toBe(false);

    await signInWithEmail('user-a@example.com', 'password123');
    await sendPasswordReset('user-a@example.com');
    await signOutAccount();

    expect(mockClient.auth.signUp).toHaveBeenCalledTimes(1);
    expect(mockClient.auth.signInWithPassword).toHaveBeenCalledTimes(1);
    expect(mockClient.auth.resetPasswordForEmail).toHaveBeenCalledTimes(1);
    expect(mockClient.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('pushes local records & media blobs and pulls remote records onto a clean device', async () => {
    const { mockClient, remoteRows, storageFiles } = createMockSupabase('user-a');
    vi.spyOn(supabaseModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(supabaseModule, 'getSupabaseClient').mockReturnValue(mockClient as never);

    const checkIn = await createRecord<CheckInRecord>('checkIns', {
      date: '2027-01-01',
      period: 'morning',
      mood: 5,
      energy: 4,
      intention: 'Cloud sync test',
    });

    const media = await createRecord<MediaAssetRecord>('mediaAssets', {
      date: '2027-01-01',
      kind: 'photo',
      fileName: 'sunrise.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 4,
      capturedAt: '2027-01-01T06:00:00.000Z',
      parentModule: 'memory',
      parentId: 'mem-1',
      hasThumbnail: false,
    });
    await db.mediaBlobs.put({
      id: media.id,
      originalBlob: new Blob(['1234'], { type: 'image/jpeg' }),
      thumbnailBlob: null,
      mimeType: 'image/jpeg',
      updatedAt: media.updatedAt,
    });

    const pushResult = await runSynchronisation();
    expect(pushResult.pushed).toBe(2);
    expect(pushResult.failed).toBe(0);
    expect(remoteRows).toHaveLength(2);
    expect(storageFiles.has(`user-a/${media.id}`)).toBe(true);

    // Simulate a second clean device pulling from cloud
    await db.delete();
    await db.open();

    const pullResult = await runSynchronisation();
    expect(pullResult.pulled).toBe(2);
    const restoredCheckIns = await listActiveRecords<CheckInRecord>('checkIns');
    expect(restoredCheckIns).toHaveLength(1);
    expect(restoredCheckIns[0]?.id).toBe(checkIn.id);
    expect(restoredCheckIns[0]?.syncStatus).toBe('synced');
    const restoredBlob = await db.mediaBlobs.get(media.id);
    expect(restoredBlob).toBeDefined();
  });

  it('flags conflict without overwriting local edit when remote is newer', async () => {
    const { mockClient, remoteRows } = createMockSupabase('user-a');
    vi.spyOn(supabaseModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(supabaseModule, 'getSupabaseClient').mockReturnValue(mockClient as never);

    const rec = await createRecord<CheckInRecord>('checkIns', {
      date: '2027-01-02',
      period: 'evening',
      mood: 4,
      energy: 3,
      journal: 'Local draft',
    });

    // Simulate newer remote version on server
    remoteRows.push({
      user_id: 'user-a',
      table_name: 'checkIns',
      record_id: rec.id,
      payload: { ...rec, journal: 'Remote newer', updatedAt: '2099-01-01T00:00:00.000Z' },
      updated_at: '2099-01-01T00:00:00.000Z',
      deleted_at: null,
    });

    const result = await runSynchronisation();
    expect(result.conflicts).toBe(1);
    expect(result.pushed).toBe(0);

    const localAfter = await db.checkIns.get(rec.id);
    expect(localAfter?.journal).toBe('Local draft');
    const queueAfter = await db.syncQueue.toArray();
    expect(queueAfter[0]?.lastError).toContain('Conflict');
  });

  it('isolates pending queue and cloud records when switching accounts', async () => {
    const { mockClient, remoteRows } = createMockSupabase('user-a');
    vi.spyOn(supabaseModule, 'isSupabaseConfigured').mockReturnValue(true);
    vi.spyOn(supabaseModule, 'getSupabaseClient').mockReturnValue(mockClient as never);

    const recA = await createRecord<CheckInRecord>('checkIns', {
      date: '2027-01-03',
      period: 'morning',
      mood: 4,
      energy: 4,
      intention: 'User A private',
    });
    await runSynchronisation();
    expect(remoteRows.filter((r) => r.user_id === 'user-a')).toHaveLength(1);

    // Local edit by user-a queued while offline
    await updateRecord<CheckInRecord>('checkIns', recA.id, { intention: 'User A offline edit' });

    // Switch to User B
    await signInWithEmail('user-b@example.com', 'password123');
    await runSynchronisation();

    // User A's records must NOT be pushed under User B
    expect(remoteRows.filter((r) => r.user_id === 'user-b')).toHaveLength(0);
    const localCheckIns = await listActiveRecords<CheckInRecord>('checkIns');
    expect(localCheckIns).toHaveLength(0);
  });
});
