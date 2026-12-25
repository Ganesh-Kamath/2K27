import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { Button, Card, CardHeader, ConfirmDialog } from '@/components/ui';
import {
  hardDeleteRecord,
  listAllDeletedRecords,
  purgeExpiredDeletedRecords,
  restoreRecord,
  type SoftDeletedEntry,
} from '@/db/repository';
import { formatDisplayDate } from '@/utils/date';
import { useToast } from '@/app/providers/ToastProvider';

export function RecycleBinSection({ onChanged }: { onChanged?: () => void }) {
  const { showToast } = useToast();
  const [entries, setEntries] = useState<SoftDeletedEntry[]>([]);
  const [emptyConfirm, setEmptyConfirm] = useState(false);
  const [deleteEntryTarget, setDeleteEntryTarget] = useState<SoftDeletedEntry | null>(null);

  const loadDeleted = useCallback(async () => {
    await purgeExpiredDeletedRecords(30);
    const list = await listAllDeletedRecords();
    setEntries(list);
  }, []);

  useEffect(() => {
    void loadDeleted();
  }, [loadDeleted]);

  const handleRestore = async (entry: SoftDeletedEntry) => {
    await restoreRecord(entry.table, entry.record.id);
    showToast({ title: 'Record restored', tone: 'success' });
    await loadDeleted();
    onChanged?.();
  };

  const handlePermanentDelete = async () => {
    if (!deleteEntryTarget) return;
    await hardDeleteRecord(deleteEntryTarget.table, deleteEntryTarget.record.id);
    setDeleteEntryTarget(null);
    showToast({ title: 'Permanently deleted', tone: 'info' });
    await loadDeleted();
    onChanged?.();
  };

  const handleEmptyBin = async () => {
    for (const entry of entries) {
      await hardDeleteRecord(entry.table, entry.record.id);
    }
    setEmptyConfirm(false);
    showToast({ title: 'Recycle Bin emptied', tone: 'info' });
    await loadDeleted();
    onChanged?.();
  };

  const hasUnsynced = entries.some((e) => e.record.syncStatus === 'pending');

  return (
    <Card>
      <CardHeader
        title="30-Day Recycle Bin"
        subtitle="Deleted records are retained for 30 days before automatic permanent removal."
        action={
          entries.length > 0 ? (
            <Button variant="danger" size="sm" onClick={() => setEmptyConfirm(true)}>
              Empty Bin ({entries.length})
            </Button>
          ) : null
        }
      />
      {entries.length === 0 ? (
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>
          Recycle Bin is empty.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          {entries.map((entry) => {
            const label =
              entry.record.title ||
              entry.record.name ||
              entry.record.placeName ||
              entry.record.description ||
              entry.record.id.slice(0, 8);
            return (
              <div
                key={`${entry.table}-${entry.record.id}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div>
                  <div style={{ fontSize: 'var(--text-sm)', fontWeight: 500 }}>{label}</div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                    {entry.table} · {formatDisplayDate(entry.record.date)}
                    {entry.record.syncStatus === 'pending' ? ' · Unsynchronised' : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button size="sm" variant="secondary" onClick={() => void handleRestore(entry)}>
                    <RotateCcw size={13} />
                    Restore
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label="Permanently delete"
                    onClick={() => setDeleteEntryTarget(entry)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteEntryTarget)}
        onClose={() => setDeleteEntryTarget(null)}
        onConfirm={() => void handlePermanentDelete()}
        title="Permanently Delete Record?"
        message={
          deleteEntryTarget?.record.syncStatus === 'pending'
            ? 'This record has unsynchronised local changes and will be permanently lost.'
            : 'This action cannot be undone.'
        }
        confirmLabel="Delete Forever"
        destructive
      />

      <ConfirmDialog
        open={emptyConfirm}
        onClose={() => setEmptyConfirm(false)}
        onConfirm={() => void handleEmptyBin()}
        title="Empty Recycle Bin?"
        message={
          hasUnsynced
            ? 'Some items in the Recycle Bin are unsynchronised. Emptying the bin will permanently remove all of them.'
            : 'All items in the Recycle Bin will be permanently deleted.'
        }
        confirmLabel="Empty Recycle Bin"
        destructive
      />
    </Card>
  );
}
