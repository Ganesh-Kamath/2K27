import type { Table } from 'dexie';
import { db } from '@/db/database';
import type { BaseRecord } from '@/types/records';
import { generateId, nowIsoUtc, todayIsoDate, yearFromDate } from '@/utils/date';

export const RECORD_TABLES = [
  'checkIns',
  'activities',
  'tasks',
  'habits',
  'habitCompletions',
  'memories',
  'workouts',
  'bodyProgress',
  'sleepRecords',
  'fitnessTargets',
  'financeAccounts',
  'financeTransactions',
  'recurringRules',
  'goals',
  'bucketItems',
  'places',
  'placeVisits',
  'mediaAssets',
] as const;

export type RecordTableName = (typeof RECORD_TABLES)[number];

export interface SoftDeletedEntry {
  table: RecordTableName;
  record: BaseRecord & { title?: string; name?: string; description?: string; placeName?: string };
}

function getTable<T extends BaseRecord>(tableName: RecordTableName): Table<T, string> {
  return db.table<T, string>(tableName);
}

export function buildBaseFields(date?: string): BaseRecord {
  const effectiveDate = date ?? todayIsoDate();
  const timestamp = nowIsoUtc();
  return {
    id: generateId(),
    date: effectiveDate,
    year: yearFromDate(effectiveDate),
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    syncStatus: 'pending',
    timelineVisible: true,
  };
}

async function enqueueSync(
  tableName: string,
  recordId: string,
  operation: 'upsert' | 'delete',
  updatedAt: string
): Promise<void> {
  const existing = await db.syncQueue
    .where('recordId')
    .equals(recordId)
    .filter((item) => item.table === tableName)
    .first();

  if (existing) {
    await db.syncQueue.update(existing.id, {
      operation,
      updatedAt,
      lastError: undefined,
    });
  } else {
    await db.syncQueue.add({
      id: generateId(),
      table: tableName,
      recordId,
      operation,
      updatedAt,
      attempts: 0,
    });
  }
}

export async function createRecord<T extends BaseRecord>(
  tableName: RecordTableName,
  payload: Omit<T, keyof BaseRecord> & Partial<BaseRecord>
): Promise<T> {
  const base = buildBaseFields(payload.date);
  const record = {
    ...base,
    ...payload,
    id: payload.id ?? base.id,
    date: payload.date ?? base.date,
    year: yearFromDate(payload.date ?? base.date),
    createdAt: payload.createdAt ?? base.createdAt,
    updatedAt: base.updatedAt,
    deletedAt: null,
    syncStatus: 'pending',
  } as T;

  await db.transaction('rw', getTable<T>(tableName), db.syncQueue, async () => {
    await getTable<T>(tableName).put(record);
    await enqueueSync(tableName, record.id, 'upsert', record.updatedAt);
  });

  return record;
}

export async function updateRecord<T extends BaseRecord>(
  tableName: RecordTableName,
  id: string,
  changes: Partial<T>
): Promise<T | null> {
  const updatedAt = nowIsoUtc();

  return db.transaction('rw', getTable<T>(tableName), db.syncQueue, async () => {
    const existing = await getTable<T>(tableName).get(id);
    if (!existing) return null;

    const nextDate = changes.date ?? existing.date;
    const next: T = {
      ...existing,
      ...changes,
      id: existing.id,
      date: nextDate,
      year: yearFromDate(nextDate),
      updatedAt,
      syncStatus: 'pending',
    };

    await getTable<T>(tableName).put(next);
    await enqueueSync(tableName, id, 'upsert', updatedAt);
    return next;
  });
}

export async function softDeleteRecord<T extends BaseRecord>(
  tableName: RecordTableName,
  id: string
): Promise<boolean> {
  const deletedAt = nowIsoUtc();

  return db.transaction('rw', getTable<T>(tableName), db.syncQueue, async () => {
    const existing = await getTable<T>(tableName).get(id);
    if (!existing) return false;

    await getTable<T>(tableName).put({
      ...existing,
      deletedAt,
      updatedAt: deletedAt,
      syncStatus: 'pending',
    });
    await enqueueSync(tableName, id, 'delete', deletedAt);
    return true;
  });
}

export async function restoreRecord<T extends BaseRecord>(
  tableName: RecordTableName,
  id: string
): Promise<boolean> {
  const updatedAt = nowIsoUtc();

  return db.transaction('rw', getTable<T>(tableName), db.syncQueue, async () => {
    const existing = await getTable<T>(tableName).get(id);
    if (!existing) return false;

    await getTable<T>(tableName).put({
      ...existing,
      deletedAt: null,
      updatedAt,
      syncStatus: 'pending',
    });
    await enqueueSync(tableName, id, 'upsert', updatedAt);
    return true;
  });
}

export async function hardDeleteRecord<T extends BaseRecord>(
  tableName: RecordTableName,
  id: string
): Promise<void> {
  await db.transaction('rw', getTable<T>(tableName), db.syncQueue, db.mediaBlobs, async () => {
    await getTable<T>(tableName).delete(id);
    if (tableName === 'mediaAssets') {
      await db.mediaBlobs.delete(id);
    }
    await db.syncQueue.where('recordId').equals(id).delete();
  });
}

export async function listActiveRecords<T extends BaseRecord>(
  tableName: RecordTableName
): Promise<T[]> {
  const all = await getTable<T>(tableName).toArray();
  return all.filter((r) => r.deletedAt === null);
}

export async function listRecordsByDate<T extends BaseRecord>(
  tableName: RecordTableName,
  date: string
): Promise<T[]> {
  const rows = await getTable<T>(tableName).where('date').equals(date).toArray();
  return rows.filter((r) => r.deletedAt === null);
}

export async function listRecordsByYear<T extends BaseRecord>(
  tableName: RecordTableName,
  year: number
): Promise<T[]> {
  const rows = await getTable<T>(tableName).where('year').equals(year).toArray();
  return rows.filter((r) => r.deletedAt === null);
}

export async function listAllDeletedRecords(): Promise<SoftDeletedEntry[]> {
  const results: SoftDeletedEntry[] = [];
  for (const table of RECORD_TABLES) {
    const rows = await getTable<BaseRecord>(table).toArray();
    for (const row of rows) {
      if (row.deletedAt !== null) {
        results.push({ table, record: row });
      }
    }
  }
  return results.sort((a, b) =>
    (b.record.deletedAt ?? '').localeCompare(a.record.deletedAt ?? '')
  );
}

export async function purgeExpiredDeletedRecords(retentionDays = 30): Promise<number> {
  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  let purged = 0;

  for (const table of RECORD_TABLES) {
    const rows = await getTable<BaseRecord>(table).toArray();
    for (const row of rows) {
      if (row.deletedAt) {
        const deletedMs = Date.parse(row.deletedAt);
        if (Number.isFinite(deletedMs) && deletedMs < cutoffMs) {
          await hardDeleteRecord(table, row.id);
          purged += 1;
        }
      }
    }
  }
  return purged;
}
