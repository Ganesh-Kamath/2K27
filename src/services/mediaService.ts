import { db } from '@/db/database';
import { createRecord, softDeleteRecord } from '@/db/repository';
import type { MediaAssetRecord, MediaKind, ModuleName } from '@/types/records';
import { nowIsoUtc, todayIsoDate } from '@/utils/date';

export interface SaveMediaOptions {
  file: File | Blob;
  fileName?: string;
  kind?: MediaKind;
  date?: string;
  capturedAt?: string;
  parentModule: ModuleName;
  parentId: string;
  role?: string;
  onProgress?: (percent: number) => void;
}

async function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read Blob as ArrayBuffer'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsArrayBuffer(blob);
  });
}

async function generateImageThumbnail(file: Blob): Promise<Blob | null> {
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return null;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 420;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return null;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.78);
    });
  } catch {
    return null;
  }
}

export async function saveMediaAsset(options: SaveMediaOptions): Promise<MediaAssetRecord> {
  const { file, parentModule, parentId, role, onProgress } = options;
  const mimeType = file.type || 'application/octet-stream';
  const inferredKind: MediaKind =
    options.kind ?? (mimeType.startsWith('video/') ? 'video' : 'photo');
  const fileName =
    options.fileName ?? (file instanceof File ? file.name : `${inferredKind}-${Date.now()}`);
  const date = options.date ?? todayIsoDate();
  const capturedAt =
    options.capturedAt ??
    (file instanceof File && file.lastModified
      ? new Date(file.lastModified).toISOString()
      : nowIsoUtc());

  onProgress?.(15);

  const thumbnailBlob = inferredKind === 'photo' ? await generateImageThumbnail(file) : null;
  onProgress?.(55);

  try {
    const asset = await createRecord<MediaAssetRecord>('mediaAssets', {
      date,
      kind: inferredKind,
      fileName,
      mimeType,
      sizeBytes: file.size,
      capturedAt,
      parentModule,
      parentId,
      role,
      hasThumbnail: Boolean(thumbnailBlob),
    });

    const isJsdom =
      typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('jsdom');
    const fallbackBytes = isJsdom ? await blobToArrayBuffer(file) : undefined;

    await db.mediaBlobs.put({
      id: asset.id,
      originalBlob: file,
      thumbnailBlob,
      mimeType,
      fallbackBytes,
      updatedAt: asset.updatedAt,
    });

    onProgress?.(100);
    return asset;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new Error(
        'Browser storage quota exceeded. Please export a backup and free up space before adding more media.'
      );
    }
    throw err;
  }
}

export async function getMediaBlob(
  mediaId: string,
  preferThumbnail = false
): Promise<Blob | null> {
  const record = await db.mediaBlobs.get(mediaId);
  if (!record) return null;
  if (preferThumbnail && record.thumbnailBlob instanceof Blob) {
    return record.thumbnailBlob;
  }
  if (record.originalBlob instanceof Blob) {
    return record.originalBlob;
  }
  if (record.fallbackBytes) {
    return new Blob([record.fallbackBytes], { type: record.mimeType || 'application/octet-stream' });
  }
  return null;
}

export async function getMediaAsset(mediaId: string): Promise<MediaAssetRecord | undefined> {
  const asset = await db.mediaAssets.get(mediaId);
  if (!asset || asset.deletedAt !== null) return undefined;
  return asset;
}

export async function deleteMediaAsset(mediaId: string): Promise<void> {
  await softDeleteRecord('mediaAssets', mediaId);
}

export async function estimateStorageUsage(): Promise<{
  usageBytes: number | null;
  quotaBytes: number | null;
}> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { usageBytes: null, quotaBytes: null };
  }
  try {
    const estimate = await navigator.storage.estimate();
    return {
      usageBytes: estimate.usage ?? null,
      quotaBytes: estimate.quota ?? null,
    };
  } catch {
    return { usageBytes: null, quotaBytes: null };
  }
}
