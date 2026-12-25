import { useCallback, useEffect, useState } from 'react';
import { Moon, Plus, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  DateInput,
  Dialog,
  EmptyState,
  Select,
  Textarea,
  TimeInput,
} from '@/components/ui';
import { SimpleLineChart } from '@/components/SimpleLineChart';
import { createRecord, listActiveRecords, softDeleteRecord } from '@/db/repository';
import type { SleepRecord } from '@/types/records';
import {
  calculateSleepMinutes,
  formatDisplayDate,
  formatMinutesAsHoursMinutes,
  todayIsoDate,
} from '@/utils/date';
import { useToast } from '@/app/providers/ToastProvider';

export function SleepTab() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<SleepRecord[]>([]);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayIsoDate());
  const [bedtime, setBedtime] = useState('23:00');
  const [wakeTime, setWakeTime] = useState('07:00');
  const [quality, setQuality] = useState('4');
  const [notes, setNotes] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SleepRecord | null>(null);

  const loadSleep = useCallback(async () => {
    const rows = await listActiveRecords<SleepRecord>('sleepRecords');
    rows.sort((a, b) => b.date.localeCompare(a.date));
    setRecords(rows);
  }, []);

  useEffect(() => {
    void loadSleep();
  }, [loadSleep]);

  const previewDuration = calculateSleepMinutes(bedtime, wakeTime);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const durationMinutes = calculateSleepMinutes(bedtime, wakeTime);
    await createRecord<SleepRecord>('sleepRecords', {
      date,
      bedtime,
      wakeTime,
      durationMinutes,
      quality: Number.parseInt(quality, 10) || 3,
      notes: notes.trim() || undefined,
    });
    setOpen(false);
    setNotes('');
    showToast({ title: 'Sleep logged', tone: 'success' });
    await loadSleep();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await softDeleteRecord('sleepRecords', deleteTarget.id);
    setDeleteTarget(null);
    await loadSleep();
  };

  const chartPoints = [...records]
    .slice(0, 14)
    .reverse()
    .map((r) => ({
      label: formatDisplayDate(r.date),
      value: Number((r.durationMinutes / 60).toFixed(1)),
    }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>Sleep Tracking</h2>
        <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
          <Plus size={14} />
          Log Sleep
        </Button>
      </div>

      {records.length > 0 ? (
        <Card>
          <CardHeader title="Sleep Duration Trend (hours)" subtitle="Recent entries" />
          <SimpleLineChart points={chartPoints} unit="h" />
        </Card>
      ) : null}

      {records.length === 0 ? (
        <EmptyState
          icon={<Moon size={20} />}
          title="No sleep records yet"
          description="Log bedtime and wake-up time; midnight crossings are calculated automatically."
          actionLabel="Log Sleep"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
          {records.map((r) => (
            <Card key={r.id} style={{ padding: 'var(--space-3) var(--space-4)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-sage)' }}>
                    {formatDisplayDate(r.date)} · {r.bedtime} → {r.wakeTime}
                  </div>
                  <div className="tabular-nums" style={{ fontWeight: 600, marginTop: 2 }}>
                    {formatMinutesAsHoursMinutes(r.durationMinutes)} · Quality {r.quality}/5
                  </div>
                  {r.notes ? (
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                      {r.notes}
                    </div>
                  ) : null}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label="Delete sleep record"
                  onClick={() => setDeleteTarget(r)}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Log Sleep">
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <DateInput label="Wake-up Date" value={date} onChange={(e) => setDate(e.target.value)} required />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <TimeInput label="Bedtime" value={bedtime} onChange={(e) => setBedtime(e.target.value)} required />
            <TimeInput label="Wake-up Time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} required />
          </div>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-sage)' }}>
            Calculated duration: <strong>{formatMinutesAsHoursMinutes(previewDuration)}</strong>
          </div>
          <Select
            label="Sleep Quality (1–5)"
            value={quality}
            onChange={(e) => setQuality(e.target.value)}
            options={[
              { value: '5', label: '5 — Restorative' },
              { value: '4', label: '4 — Good' },
              { value: '3', label: '3 — Fair' },
              { value: '2', label: '2 — Fragmented' },
              { value: '1', label: '1 — Poor' },
            ]}
          />
          <Textarea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} style={{ minHeight: 68 }} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Sleep
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Sleep Record?"
        message="This record will be moved to the 30-day Recycle Bin."
        confirmLabel="Move to Recycle Bin"
        destructive
      />
    </div>
  );
}
