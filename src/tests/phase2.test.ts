import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { db } from '@/db/database';
import {
  createRecord,
  listActiveRecords,
  listAllDeletedRecords,
  restoreRecord,
  softDeleteRecord,
  updateRecord,
} from '@/db/repository';
import { getMediaBlob, saveMediaAsset } from '@/services/mediaService';
import { createBackupArchive, restoreBackupArchive } from '@/services/exportService';
import type { CheckInRecord, TaskRecord } from '@/types/records';

describe('Phase 2: Local-First Database, Media, Sync Queue & Export', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it('performs CRUD, soft delete, and recovery while maintaining the offline sync queue', async () => {
    const created = await createRecord<TaskRecord>('tasks', {
      date: '2027-01-01',
      title: 'Capture January 1 baseline',
      priority: 'high',
      completed: false,
      subtasks: [],
      recurrence: 'none',
      tags: ['baseline'],
    });

    expect(created.year).toBe(2027);
    expect(created.syncStatus).toBe('pending');

    const updated = await updateRecord<TaskRecord>('tasks', created.id, { completed: true });
    expect(updated?.completed).toBe(true);

    const activeBeforeDelete = await listActiveRecords<TaskRecord>('tasks');
    expect(activeBeforeDelete).toHaveLength(1);

    await softDeleteRecord('tasks', created.id);
    expect(await listActiveRecords<TaskRecord>('tasks')).toHaveLength(0);
    expect(await listAllDeletedRecords()).toHaveLength(1);

    await restoreRecord('tasks', created.id);
    expect(await listActiveRecords<TaskRecord>('tasks')).toHaveLength(1);

    const queue = await db.syncQueue.toArray();
    expect(queue.length).toBeGreaterThanOrEqual(1);
  });

  it('preserves original media blobs and exports/restores full backup archives', async () => {
    const sampleBlob = new Blob(['hello-2k27-image-bytes'], { type: 'image/png' });
    const asset = await saveMediaAsset({
      file: sampleBlob,
      fileName: 'jan1.png',
      date: '2027-01-01',
      parentModule: 'memory',
      parentId: 'mem-1',
    });

    const retrievedBlob = await getMediaBlob(asset.id);
    expect(retrievedBlob).not.toBeNull();
    expect(retrievedBlob?.size).toBe(sampleBlob.size);

    await createRecord<CheckInRecord>('checkIns', {
      date: '2027-01-01',
      period: 'morning',
      mood: 5,
      energy: 4,
      intention: 'Start 2027 with clarity',
    });

    const archive = await createBackupArchive();
    expect(archive.app).toBe('2K27');
    expect(archive.mediaBlobs).toHaveLength(1);

    await db.delete();
    await db.open();
    expect(await listActiveRecords<CheckInRecord>('checkIns')).toHaveLength(0);

    const restored = await restoreBackupArchive(archive);
    expect(restored.restoredRecords).toBeGreaterThanOrEqual(2);
    expect(restored.restoredMedia).toBe(1);

    const restoredCheckIns = await listActiveRecords<CheckInRecord>('checkIns');
    expect(restoredCheckIns).toHaveLength(1);
    expect(restoredCheckIns[0]?.intention).toBe('Start 2027 with clarity');
  });

  it('preserves existing records across Dexie schema migrations', async () => {
    const legacyName = `migration_test_${Date.now()}`;
    const v1Db = new Dexie(legacyName);
    v1Db.version(1).stores({
      checkIns: 'id, date, year, period, deletedAt, syncStatus',
    });
    await v1Db.open();
    await v1Db.table('checkIns').put({
      id: 'legacy-1',
      date: '2027-01-01',
      year: 2027,
      period: 'morning',
      mood: 4,
      energy: 4,
      createdAt: '2027-01-01T08:00:00.000Z',
      updatedAt: '2027-01-01T08:00:00.000Z',
      deletedAt: null,
      syncStatus: 'local',
    });
    v1Db.close();

    const v2Db = new Dexie(legacyName);
    v2Db.version(1).stores({
      checkIns: 'id, date, year, period, deletedAt, syncStatus',
    });
    v2Db
      .version(2)
      .stores({
        checkIns: 'id, date, year, period, deletedAt, syncStatus, timelineVisible',
      })
      .upgrade(async (tx) => {
        await tx
          .table('checkIns')
          .toCollection()
          .modify((r: { timelineVisible?: boolean }) => {
            if (r.timelineVisible === undefined) r.timelineVisible = true;
          });
      });

    await v2Db.open();
    const migrated = (await v2Db.table('checkIns').get('legacy-1')) as
      | { intention?: string; timelineVisible?: boolean }
      | undefined;
    expect(migrated).toBeDefined();
    expect(migrated?.timelineVisible).toBe(true);
    await v2Db.delete();
  });
});
