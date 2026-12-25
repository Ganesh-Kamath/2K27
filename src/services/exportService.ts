import { db } from '@/db/database';
import { RECORD_TABLES, type RecordTableName } from '@/db/repository';
import type { AppSettingRecord, MediaBlobRecord } from '@/types/records';
import { nowIsoUtc, todayIsoDate } from '@/utils/date';

export interface SerializedMediaBlob {
  id: string;
  mimeType: string;
  base64: string;
  updatedAt: string;
}

export interface BackupArchive {
  schemaVersion: number;
  exportedAt: string;
  app: '2K27';
  tables: Record<RecordTableName, unknown[]>;
  settings: AppSettingRecord[];
  mediaBlobs: SerializedMediaBlob[];
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        const commaIdx = reader.result.indexOf(',');
        resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result);
      } else {
        reject(new Error('Failed to read media blob as base64.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function createBackupArchive(): Promise<BackupArchive> {
  const tables = {} as Record<RecordTableName, unknown[]>;
  for (const tableName of RECORD_TABLES) {
    tables[tableName] = await db.table(tableName).toArray();
  }

  const settings = await db.settings.toArray();
  const rawBlobs = await db.mediaBlobs.toArray();
  const mediaBlobs: SerializedMediaBlob[] = [];

  for (const item of rawBlobs) {
    const blob =
      item.originalBlob instanceof Blob
        ? item.originalBlob
        : item.fallbackBytes
          ? new Blob([item.fallbackBytes], { type: item.mimeType || 'application/octet-stream' })
          : null;
    if (!blob) continue;
    const base64 = await blobToBase64(blob);
    mediaBlobs.push({
      id: item.id,
      mimeType: blob.type || item.mimeType || 'application/octet-stream',
      base64,
      updatedAt: item.updatedAt,
    });
  }

  return {
    schemaVersion: 2,
    exportedAt: nowIsoUtc(),
    app: '2K27',
    tables,
    settings,
    mediaBlobs,
  };
}

export function downloadBackupFile(archive: BackupArchive): string {
  const fileName = `2k27-backup-${todayIsoDate()}.json`;
  const json = JSON.stringify(archive, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);

  return fileName;
}

export function validateBackupArchive(raw: unknown): raw is BackupArchive {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Partial<BackupArchive>;
  return (
    obj.app === '2K27' &&
    typeof obj.schemaVersion === 'number' &&
    typeof obj.exportedAt === 'string' &&
    Boolean(obj.tables && typeof obj.tables === 'object')
  );
}

export async function restoreBackupArchive(archive: BackupArchive): Promise<{
  restoredRecords: number;
  restoredMedia: number;
}> {
  if (!validateBackupArchive(archive)) {
    throw new Error('Invalid 2K27 backup file format.');
  }

  let restoredRecords = 0;
  let restoredMedia = 0;

  let blobRows: MediaBlobRecord[] = [];
  if (Array.isArray(archive.mediaBlobs) && archive.mediaBlobs.length > 0) {
    const isJsdom =
      typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('jsdom');
    blobRows = await Promise.all(
      archive.mediaBlobs.map(async (b) => {
        const restoredBlob = base64ToBlob(b.base64, b.mimeType);
        return {
          id: b.id,
          originalBlob: restoredBlob,
          thumbnailBlob: null,
          mimeType: b.mimeType,
          fallbackBytes: isJsdom
            ? await new Promise<ArrayBuffer>((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () =>
                  reader.result instanceof ArrayBuffer
                    ? resolve(reader.result)
                    : reject(new Error('Failed to read restored Blob'));
                reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
                reader.readAsArrayBuffer(restoredBlob);
              })
            : undefined,
          updatedAt: b.updatedAt,
        };
      })
    );
  }

  await db.transaction('rw', [...RECORD_TABLES.map((t) => db.table(t)), db.settings, db.mediaBlobs], async () => {
    for (const tableName of RECORD_TABLES) {
      const rows = archive.tables[tableName];
      if (Array.isArray(rows) && rows.length > 0) {
        await db.table(tableName).bulkPut(rows);
        restoredRecords += rows.length;
      }
    }

    if (Array.isArray(archive.settings) && archive.settings.length > 0) {
      await db.settings.bulkPut(archive.settings);
    }

    if (blobRows.length > 0) {
      await db.mediaBlobs.bulkPut(blobRows);
      restoredMedia += blobRows.length;
    }
  });

  return { restoredRecords, restoredMedia };
}
