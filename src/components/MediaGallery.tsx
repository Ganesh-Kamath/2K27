import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { getMediaAsset, getMediaBlob } from '@/services/mediaService';
import type { MediaKind } from '@/types/records';

interface LoadedMediaItem {
  id: string;
  url: string;
  kind: MediaKind;
  fileName: string;
}

interface MediaGalleryProps {
  mediaIds: string[];
  onRemove?: (id: string) => void;
  height?: number;
}

export function MediaGallery({ mediaIds, onRemove, height = 160 }: MediaGalleryProps) {
  const [items, setItems] = useState<LoadedMediaItem[]>([]);

  useEffect(() => {
    let active = true;
    const createdUrls: string[] = [];

    async function loadAll() {
      const loaded: LoadedMediaItem[] = [];
      for (const id of mediaIds) {
        const asset = await getMediaAsset(id);
        const blob = await getMediaBlob(id, false);
        if (!asset || !blob) continue;
        const url = URL.createObjectURL(blob);
        createdUrls.push(url);
        loaded.push({
          id,
          url,
          kind: asset.kind,
          fileName: asset.fileName,
        });
      }
      if (active) {
        setItems(loaded);
      }
    }

    void loadAll();

    return () => {
      active = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [mediaIds]);

  if (items.length === 0) return null;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
        gap: 'var(--space-2)',
      }}
    >
      {items.map((item) => (
        <div
          key={item.id}
          style={{
            position: 'relative',
            borderRadius: 'var(--radius-md)',
            overflow: 'hidden',
            border: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-subtle)',
            height,
          }}
        >
          {item.kind === 'video' ? (
            <video
              src={item.url}
              controls
              playsInline
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <img
              src={item.url}
              alt={item.fileName}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          )}
          {onRemove ? (
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              aria-label={`Remove ${item.fileName}`}
              style={{
                position: 'absolute',
                top: 6,
                right: 6,
                width: 26,
                height: 26,
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-default)',
                backgroundColor: 'rgba(18, 16, 14, 0.78)',
                color: '#f4efe6',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Trash2 size={13} />
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
