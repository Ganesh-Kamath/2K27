import { useCallback, useEffect, useState } from 'react';
import { Pause, Play, Plus, Square, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  DateInput,
  Dialog,
  EmptyState,
  Input,
  Select,
  Textarea,
  TimeInput,
} from '@/components/ui';
import { MediaCapture } from '@/components/MediaCapture';
import { MediaGallery } from '@/components/MediaGallery';
import { db } from '@/db/database';
import { createRecord, listRecordsByDate, softDeleteRecord, updateRecord } from '@/db/repository';
import type { ActiveTimerState, ActivityRecord, MediaAssetRecord } from '@/types/records';
import {
  calculateTimeRangeMinutes,
  formatMinutesAsHoursMinutes,
  generateId,
} from '@/utils/date';
import { useToast } from '@/app/providers/ToastProvider';

const DEFAULT_CATEGORIES = [
  'College & Education',
  'Work & Projects',
  'Personal',
  'Fitness',
  'Social',
  'Family',
  'Travel',
  'Entertainment',
  'Daily Routine',
  'Other',
];

const TIMER_KEY = 'active_activity_timer';

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ActivitiesTab({ date }: { date: string }) {
  const { showToast } = useToast();
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [timer, setTimer] = useState<ActiveTimerState | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [timerTitle, setTimerTitle] = useState('');
  const [timerCategory, setTimerCategory] = useState('Work & Projects');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityRecord | null>(null);
  const [draftId, setDraftId] = useState(() => generateId());
  const [entryDate, setEntryDate] = useState(date);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Personal');
  const [customCategory, setCustomCategory] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [manualDuration, setManualDuration] = useState('');
  const [location, setLocation] = useState('');
  const [peopleText, setPeopleText] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [description, setDescription] = useState('');
  const [mediaIds, setMediaIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ActivityRecord | null>(null);

  const loadData = useCallback(async () => {
    const [rows, activeTimer] = await Promise.all([
      listRecordsByDate<ActivityRecord>('activities', date),
      db.activeTimers.get(TIMER_KEY),
    ]);
    rows.sort((a, b) => (b.startTime ?? b.createdAt).localeCompare(a.startTime ?? a.createdAt));
    setActivities(rows);
    setTimer(activeTimer ?? null);
    if (activeTimer) {
      setTimerTitle(activeTimer.title);
      setTimerCategory(activeTimer.category);
    }
  }, [date]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!timer?.isRunning) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer?.isRunning]);

  const currentElapsedMs = timer
    ? timer.accumulatedMs + (timer.isRunning ? Math.max(0, nowMs - timer.startedAtMs) : 0)
    : 0;

  const startTimer = async () => {
    const next: ActiveTimerState = {
      id: TIMER_KEY,
      title: timerTitle.trim() || 'Focused session',
      category: timerCategory,
      startedAtMs: Date.now(),
      accumulatedMs: 0,
      isRunning: true,
      date,
    };
    await db.activeTimers.put(next);
    setNowMs(Date.now());
    setTimer(next);
  };

  const pauseTimer = async () => {
    if (!timer || !timer.isRunning) return;
    const next: ActiveTimerState = {
      ...timer,
      accumulatedMs: timer.accumulatedMs + Math.max(0, Date.now() - timer.startedAtMs),
      isRunning: false,
    };
    await db.activeTimers.put(next);
    setTimer(next);
  };

  const resumeTimer = async () => {
    if (!timer || timer.isRunning) return;
    const next: ActiveTimerState = {
      ...timer,
      startedAtMs: Date.now(),
      isRunning: true,
    };
    await db.activeTimers.put(next);
    setNowMs(Date.now());
    setTimer(next);
  };

  const stopAndSaveTimer = async () => {
    if (!timer) return;
    const totalMs =
      timer.accumulatedMs + (timer.isRunning ? Math.max(0, Date.now() - timer.startedAtMs) : 0);
    const durationMinutes = Math.max(1, Math.round(totalMs / 60000));

    await createRecord<ActivityRecord>('activities', {
      date: timer.date,
      title: timer.title,
      category: timer.category,
      durationMinutes,
    });
    await db.activeTimers.delete(TIMER_KEY);
    setTimer(null);
    setTimerTitle('');
    showToast({
      title: 'Activity recorded',
      description: `Saved ${formatMinutesAsHoursMinutes(durationMinutes)}.`,
      tone: 'success',
    });
    await loadData();
  };

  const openNew = () => {
    setEditing(null);
    setDraftId(generateId());
    setEntryDate(date);
    setTitle('');
    setCategory('Personal');
    setCustomCategory('');
    setStartTime(new Date().toTimeString().slice(0, 5));
    setEndTime('');
    setManualDuration('');
    setLocation('');
    setPeopleText('');
    setTagsText('');
    setDescription('');
    setMediaIds([]);
    setEditorOpen(true);
  };

  const openEdit = (item: ActivityRecord) => {
    setEditing(item);
    setDraftId(item.id);
    setEntryDate(item.date);
    setTitle(item.title);
    if (DEFAULT_CATEGORIES.includes(item.category)) {
      setCategory(item.category);
      setCustomCategory('');
    } else {
      setCategory('Other');
      setCustomCategory(item.category);
    }
    setStartTime(item.startTime ?? '');
    setEndTime(item.endTime ?? '');
    setManualDuration(item.durationMinutes ? String(item.durationMinutes) : '');
    setLocation(item.location ?? '');
    setPeopleText((item.people ?? []).join(', '));
    setTagsText((item.tags ?? []).join(', '));
    setDescription(item.description ?? '');
    setMediaIds(item.mediaIds ?? []);
    setEditorOpen(true);
  };

  const computedRangeMinutes =
    startTime && endTime ? calculateTimeRangeMinutes(startTime, endTime) : null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const resolvedCategory =
      category === 'Other' && customCategory.trim() ? customCategory.trim() : category;
    const durationMinutes =
      computedRangeMinutes ?? (manualDuration ? Number.parseInt(manualDuration, 10) : undefined);

    const payload = {
      date: entryDate,
      title: title.trim(),
      category: resolvedCategory,
      startTime: startTime || undefined,
      endTime: endTime || undefined,
      durationMinutes: Number.isFinite(durationMinutes) ? durationMinutes : undefined,
      location: location.trim() || undefined,
      people: peopleText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      tags: tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      description: description.trim() || undefined,
      mediaIds,
    };

    if (editing) {
      await updateRecord<ActivityRecord>('activities', editing.id, payload);
      showToast({ title: 'Activity updated', tone: 'success' });
    } else {
      await createRecord<ActivityRecord>('activities', { id: draftId, ...payload });
      showToast({ title: 'Activity added', tone: 'success' });
    }
    setEditorOpen(false);
    await loadData();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await softDeleteRecord('activities', deleteTarget.id);
    setDeleteTarget(null);
    showToast({ title: 'Activity moved to Recycle Bin', tone: 'info' });
    await loadData();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <Card elevated>
        <CardHeader
          title="Activity Timer"
          subtitle="Persists across browser restarts using stored timestamps."
        />
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 'var(--space-4)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', flex: 1 }}>
            <div style={{ minWidth: 200, flex: 1 }}>
              <Input
                label="What are you doing?"
                placeholder="Deep work, reading, walking…"
                value={timerTitle}
                onChange={(e) => setTimerTitle(e.target.value)}
                disabled={Boolean(timer)}
              />
            </div>
            <div style={{ minWidth: 160 }}>
              <Select
                label="Category"
                value={timerCategory}
                onChange={(e) => setTimerCategory(e.target.value)}
                disabled={Boolean(timer)}
                options={DEFAULT_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <span
              className="font-mono tabular-nums"
              style={{ fontSize: 'var(--text-xl)', fontWeight: 600, color: 'var(--accent-gold)' }}
            >
              {formatElapsed(currentElapsedMs)}
            </span>
            {!timer ? (
              <Button variant="primary" onClick={() => void startTimer()}>
                <Play size={15} />
                Start
              </Button>
            ) : (
              <>
                {timer.isRunning ? (
                  <Button variant="secondary" onClick={() => void pauseTimer()}>
                    <Pause size={15} />
                    Pause
                  </Button>
                ) : (
                  <Button variant="primary" onClick={() => void resumeTimer()}>
                    <Play size={15} />
                    Resume
                  </Button>
                )}
                <Button variant="sage" onClick={() => void stopAndSaveTimer()}>
                  <Square size={14} />
                  Stop & Save
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>Recorded Activities</h2>
        <Button variant="primary" size="sm" onClick={openNew}>
          <Plus size={14} />
          Log Activity
        </Button>
      </div>

      {activities.length === 0 ? (
        <EmptyState
          title="No activities logged for this date"
          description="Use the live timer above or log an activity manually."
          actionLabel="Log Activity"
          onAction={openNew}
        />
      ) : (
        <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
          {activities.map((item) => (
            <Card key={item.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
                    {item.category}
                    {item.startTime ? ` · ${item.startTime}` : ''}
                    {item.endTime ? `–${item.endTime}` : ''}
                    {item.durationMinutes
                      ? ` · ${formatMinutesAsHoursMinutes(item.durationMinutes)}`
                      : ''}
                  </div>
                  <div style={{ fontSize: 'var(--text-md)', fontWeight: 600, marginTop: 2 }}>
                    {item.title}
                  </div>
                  {item.description ? (
                    <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginTop: 4 }}>
                      {item.description}
                    </p>
                  ) : null}
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label="Delete activity"
                    onClick={() => setDeleteTarget(item)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
              {item.mediaIds && item.mediaIds.length > 0 ? (
                <div style={{ marginTop: 'var(--space-3)' }}>
                  <MediaGallery mediaIds={item.mediaIds} height={120} />
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit Activity' : 'Log Activity'}
      >
        <form
          onSubmit={handleSave}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          <Input
            label="Activity Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <DateInput label="Date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} required />
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={DEFAULT_CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
          </div>
          {category === 'Other' ? (
            <Input
              label="Custom Category"
              placeholder="e.g., Volunteering"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
            />
          ) : null}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-3)' }}>
            <TimeInput label="Start Time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            <TimeInput label="End Time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            <Input
              label="Duration (min)"
              type="number"
              min={1}
              value={computedRangeMinutes !== null ? String(computedRangeMinutes) : manualDuration}
              onChange={(e) => setManualDuration(e.target.value)}
              disabled={computedRangeMinutes !== null}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Input label="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
            <Input
              label="People (comma-separated)"
              value={peopleText}
              onChange={(e) => setPeopleText(e.target.value)}
            />
          </div>
          <Input
            label="Tags (comma-separated)"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
          />
          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ minHeight: 72 }}
          />
          <MediaCapture
            parentModule="activity"
            parentId={draftId}
            date={entryDate}
            onUploaded={(assets: MediaAssetRecord[]) =>
              setMediaIds((prev) => [...prev, ...assets.map((a) => a.id)])
            }
            compact
          />
          <MediaGallery
            mediaIds={mediaIds}
            onRemove={(id) => setMediaIds((prev) => prev.filter((m) => m !== id))}
            height={100}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Activity
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Activity?"
        message="This activity will be moved to the 30-day Recycle Bin."
        confirmLabel="Move to Recycle Bin"
        destructive
      />
    </div>
  );
}
