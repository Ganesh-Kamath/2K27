import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Plus, Target, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import {
  Button,
  Card,
  ConfirmDialog,
  DateInput,
  Dialog,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '@/components/ui';
import { MediaCapture } from '@/components/MediaCapture';
import { MediaGallery } from '@/components/MediaGallery';
import { createRecord, listActiveRecords, softDeleteRecord, updateRecord } from '@/db/repository';
import type {
  BucketListItemRecord,
  BucketStatus,
  GoalRecord,
  GoalStatus,
  MediaAssetRecord,
} from '@/types/records';
import { formatDisplayDate, generateId, todayIsoDate } from '@/utils/date';
import { useToast } from '@/app/providers/ToastProvider';

type GoalsTab = 'annual' | 'bucket';
type BucketFilter = 'all' | 'pending' | 'completed';

const STATUS_LABELS: Record<GoalStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
  not_completed: 'Not Completed',
};

export function GoalsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const activeTab: GoalsTab = searchParams.get('tab') === 'bucket' ? 'bucket' : 'annual';

  // Annual Goals state
  const [goals, setGoals] = useState<GoalRecord[]>([]);
  const [goalYear, setGoalYear] = useState<string>(String(new Date().getFullYear()));
  const [goalOpen, setGoalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalRecord | null>(null);
  const [gTitle, setGTitle] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gDeadline, setGDeadline] = useState('');
  const [gStatus, setGStatus] = useState<GoalStatus>('not_started');
  const [gNotes, setGNotes] = useState('');
  const [deleteGoalTarget, setDeleteGoalTarget] = useState<GoalRecord | null>(null);

  // Bucket List state
  const [bucketItems, setBucketItems] = useState<BucketListItemRecord[]>([]);
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>('all');
  const [bucketOpen, setBucketOpen] = useState(false);
  const [activeSlot, setActiveSlot] = useState<number>(1);
  const [editingBucket, setEditingBucket] = useState<BucketListItemRecord | null>(null);
  const [draftBucketId, setDraftBucketId] = useState(() => generateId());
  const [bTitle, setBTitle] = useState('');
  const [bDesc, setBDesc] = useState('');
  const [bLocation, setBLocation] = useState('');
  const [bNotes, setBNotes] = useState('');
  const [bStatus, setBStatus] = useState<BucketStatus>('pending');
  const [bCompletedDate, setBCompletedDate] = useState('');
  const [bMediaIds, setBMediaIds] = useState<string[]>([]);

  const loadAll = useCallback(async () => {
    const [gRows, bRows] = await Promise.all([
      listActiveRecords<GoalRecord>('goals'),
      listActiveRecords<BucketListItemRecord>('bucketItems'),
    ]);
    setGoals(gRows);
    setBucketItems(bRows);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const yearOptions = useMemo(() => {
    const set = new Set<string>([String(new Date().getFullYear()), '2027']);
    goals.forEach((g) => set.add(String(g.year)));
    return Array.from(set)
      .sort((a, b) => b.localeCompare(a))
      .map((y) => ({ value: y, label: y }));
  }, [goals]);

  const filteredGoals = useMemo(
    () => goals.filter((g) => String(g.year) === goalYear),
    [goals, goalYear]
  );

  const openNewGoal = () => {
    setEditingGoal(null);
    setGTitle('');
    setGDesc('');
    setGDeadline('');
    setGStatus('not_started');
    setGNotes('');
    setGoalOpen(true);
  };

  const openEditGoal = (g: GoalRecord) => {
    setEditingGoal(g);
    setGTitle(g.title);
    setGDesc(g.description ?? '');
    setGDeadline(g.deadline ?? '');
    setGStatus(g.status);
    setGNotes(g.notes ?? '');
    setGoalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gTitle.trim()) return;
    const completedDate =
      gStatus === 'completed' ? editingGoal?.completedDate ?? todayIsoDate() : undefined;

    const payload = {
      date: editingGoal?.date ?? `${goalYear}-01-01`,
      title: gTitle.trim(),
      description: gDesc.trim() || undefined,
      deadline: gDeadline || undefined,
      status: gStatus,
      notes: gNotes.trim() || undefined,
      completedDate,
    };

    if (editingGoal) {
      await updateRecord<GoalRecord>('goals', editingGoal.id, payload);
      showToast({ title: 'Goal updated', tone: 'success' });
    } else {
      await createRecord<GoalRecord>('goals', payload);
      showToast({ title: 'Goal added', tone: 'success' });
    }
    setGoalOpen(false);
    await loadAll();
  };

  const handleDeleteGoal = async () => {
    if (!deleteGoalTarget) return;
    await softDeleteRecord('goals', deleteGoalTarget.id);
    setDeleteGoalTarget(null);
    await loadAll();
  };

  // Bucket List helpers
  const slotMap = useMemo(() => {
    const map = new Map<number, BucketListItemRecord>();
    for (const item of bucketItems) {
      map.set(item.slotNumber, item);
    }
    return map;
  }, [bucketItems]);

  const slots = useMemo(() => {
    const arr = Array.from({ length: 100 }, (_, i) => i + 1);
    return arr.filter((num) => {
      const item = slotMap.get(num);
      if (bucketFilter === 'all') return true;
      if (bucketFilter === 'completed') return item?.status === 'completed';
      return !item || item.status === 'pending';
    });
  }, [slotMap, bucketFilter]);

  const openSlotEditor = (slotNumber: number) => {
    const existing = slotMap.get(slotNumber) ?? null;
    setActiveSlot(slotNumber);
    setEditingBucket(existing);
    setDraftBucketId(existing?.id ?? generateId());
    setBTitle(existing?.title ?? '');
    setBDesc(existing?.description ?? '');
    setBLocation(existing?.location ?? '');
    setBNotes(existing?.notes ?? '');
    setBStatus(existing?.status ?? 'pending');
    setBCompletedDate(existing?.completedDate ?? '');
    setBMediaIds(existing?.mediaIds ?? []);
    setBucketOpen(true);
  };

  const handleSaveBucket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bTitle.trim()) return;
    const completedDate =
      bStatus === 'completed' ? bCompletedDate || todayIsoDate() : undefined;

    const payload = {
      date: completedDate ?? todayIsoDate(),
      slotNumber: activeSlot,
      title: bTitle.trim(),
      description: bDesc.trim() || undefined,
      location: bLocation.trim() || undefined,
      notes: bNotes.trim() || undefined,
      status: bStatus,
      completedDate,
      mediaIds: bMediaIds,
    };

    if (editingBucket) {
      await updateRecord<BucketListItemRecord>('bucketItems', editingBucket.id, payload);
      showToast({ title: `Bucket #${activeSlot} updated`, tone: 'success' });
    } else {
      await createRecord<BucketListItemRecord>('bucketItems', { id: draftBucketId, ...payload });
      showToast({ title: `Bucket #${activeSlot} saved`, tone: 'success' });
    }
    setBucketOpen(false);
    await loadAll();
  };

  const today = todayIsoDate();

  return (
    <>
      <PageHeader
        eyebrow="Milestones"
        title="Goals & Bucket List"
        subtitle="Annual goals preserved across years alongside your 100-space lifetime Bucket List."
        actions={
          activeTab === 'annual' ? (
            <Button variant="primary" onClick={openNewGoal}>
              <Plus size={15} />
              Add Annual Goal
            </Button>
          ) : null
        }
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: 'var(--space-5)' }}>
        <Button
          size="sm"
          variant={activeTab === 'annual' ? 'primary' : 'secondary'}
          onClick={() => setSearchParams({ tab: 'annual' })}
        >
          Annual Goals
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'bucket' ? 'primary' : 'secondary'}
          onClick={() => setSearchParams({ tab: 'bucket' })}
        >
          Bucket List (100)
        </Button>
      </div>

      {activeTab === 'annual' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ width: 140 }}>
            <Select
              label="Year"
              value={goalYear}
              onChange={(e) => setGoalYear(e.target.value)}
              options={yearOptions}
            />
          </div>

          {filteredGoals.length === 0 ? (
            <EmptyState
              icon={<Target size={20} />}
              title={`No goals set for ${goalYear}`}
              description="Define meaningful annual goals with optional deadlines and track their status."
              actionLabel="Add Annual Goal"
              onAction={openNewGoal}
            />
          ) : (
            <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
              {filteredGoals.map((g) => {
                const isOverdue =
                  Boolean(g.deadline) &&
                  g.deadline! < today &&
                  g.status !== 'completed' &&
                  g.status !== 'not_completed';
                return (
                  <Card key={g.id} style={{ padding: 'var(--space-4)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                      <div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                          <span
                            style={{
                              fontSize: 'var(--text-xs)',
                              fontWeight: 600,
                              color:
                                g.status === 'completed'
                                  ? 'var(--accent-sage)'
                                  : isOverdue
                                    ? 'var(--status-danger)'
                                    : 'var(--accent-gold)',
                            }}
                          >
                            {STATUS_LABELS[g.status]}
                            {isOverdue ? ' · Overdue' : ''}
                          </span>
                          {g.deadline ? (
                            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                              Deadline: {formatDisplayDate(g.deadline)}
                            </span>
                          ) : null}
                          {g.completedDate ? (
                            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-sage)' }}>
                              Completed {formatDisplayDate(g.completedDate)}
                            </span>
                          ) : null}
                        </div>
                        <div style={{ fontWeight: 600, fontSize: 'var(--text-md)', marginTop: 4 }}>
                          {g.title}
                        </div>
                        {g.description ? (
                          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginTop: 4 }}>
                            {g.description}
                          </p>
                        ) : null}
                      </div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <Button variant="ghost" size="sm" onClick={() => openEditGoal(g)}>
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          iconOnly
                          aria-label="Delete goal"
                          onClick={() => setDeleteGoalTarget(g)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['all', 'pending', 'completed'] as const).map((f) => (
                <Button
                  key={f}
                  size="sm"
                  variant={bucketFilter === f ? 'primary' : 'secondary'}
                  onClick={() => setBucketFilter(f)}
                  style={{ textTransform: 'capitalize' }}
                >
                  {f}
                </Button>
              ))}
            </div>
            <div className="tabular-nums" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
              {bucketItems.filter((b) => b.status === 'completed').length} completed ·{' '}
              {bucketItems.length} / 100 filled
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
              gap: 'var(--space-2)',
            }}
          >
            {slots.map((slotNum) => {
              const item = slotMap.get(slotNum);
              const done = item?.status === 'completed';
              return (
                <button
                  key={slotNum}
                  type="button"
                  onClick={() => openSlotEditor(slotNum)}
                  style={{
                    textAlign: 'left',
                    padding: 'var(--space-3)',
                    borderRadius: 'var(--radius-md)',
                    border: done
                      ? '1px solid var(--accent-sage-border)'
                      : item
                        ? '1px solid var(--accent-gold-border)'
                        : '1px dashed var(--border-default)',
                    backgroundColor: done
                      ? 'var(--accent-sage-soft)'
                      : item
                        ? 'var(--bg-surface)'
                        : 'var(--bg-subtle)',
                    cursor: 'pointer',
                    minHeight: 84,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span
                      className="font-mono tabular-nums"
                      style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}
                    >
                      #{slotNum}
                    </span>
                    {done ? <CheckCircle2 size={14} color="var(--accent-sage)" /> : null}
                  </div>
                  <div
                    style={{
                      fontSize: 'var(--text-xs)',
                      fontWeight: item ? 600 : 400,
                      color: item ? 'var(--text-primary)' : 'var(--text-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                    }}
                  >
                    {item ? item.title : 'Empty slot'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <Dialog open={goalOpen} onClose={() => setGoalOpen(false)} title={editingGoal ? 'Edit Goal' : 'New Annual Goal'}>
        <form onSubmit={handleSaveGoal} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <Input label="Goal Title" value={gTitle} onChange={(e) => setGTitle(e.target.value)} required />
          <Textarea label="Description (optional)" value={gDesc} onChange={(e) => setGDesc(e.target.value)} style={{ minHeight: 68 }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Select
              label="Status"
              value={gStatus}
              onChange={(e) => setGStatus(e.target.value as GoalStatus)}
              options={[
                { value: 'not_started', label: 'Not Started' },
                { value: 'in_progress', label: 'In Progress' },
                { value: 'completed', label: 'Completed' },
                { value: 'not_completed', label: 'Not Completed' },
              ]}
            />
            <DateInput label="Deadline (optional)" value={gDeadline} onChange={(e) => setGDeadline(e.target.value)} />
          </div>
          <Textarea label="Notes (optional)" value={gNotes} onChange={(e) => setGNotes(e.target.value)} style={{ minHeight: 60 }} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setGoalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Goal</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={bucketOpen} onClose={() => setBucketOpen(false)} title={`Bucket List #${activeSlot}`}>
        <form onSubmit={handleSaveBucket} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <Input label="Title" placeholder="See the Northern Lights" value={bTitle} onChange={(e) => setBTitle(e.target.value)} required />
          <Textarea label="Description (optional)" value={bDesc} onChange={(e) => setBDesc(e.target.value)} style={{ minHeight: 64 }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Select
              label="Status"
              value={bStatus}
              onChange={(e) => setBStatus(e.target.value as BucketStatus)}
              options={[
                { value: 'pending', label: 'Pending' },
                { value: 'completed', label: 'Completed' },
              ]}
            />
            <Input label="Location (optional)" value={bLocation} onChange={(e) => setBLocation(e.target.value)} />
          </div>
          {bStatus === 'completed' ? (
            <DateInput
              label="Completion Date"
              value={bCompletedDate || todayIsoDate()}
              onChange={(e) => setBCompletedDate(e.target.value)}
            />
          ) : null}
          <Textarea label="Notes (optional)" value={bNotes} onChange={(e) => setBNotes(e.target.value)} style={{ minHeight: 60 }} />
          <MediaCapture
            parentModule="bucket_item"
            parentId={draftBucketId}
            date={bCompletedDate || todayIsoDate()}
            onUploaded={(assets: MediaAssetRecord[]) =>
              setBMediaIds((prev) => [...prev, ...assets.map((a) => a.id)])
            }
            compact
          />
          <MediaGallery
            mediaIds={bMediaIds}
            onRemove={(id) => setBMediaIds((prev) => prev.filter((m) => m !== id))}
            height={100}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setBucketOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Item</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteGoalTarget)}
        onClose={() => setDeleteGoalTarget(null)}
        onConfirm={() => void handleDeleteGoal()}
        title="Delete Goal?"
        message="This goal will be moved to the 30-day Recycle Bin."
        confirmLabel="Move to Recycle Bin"
        destructive
      />
    </>
  );
}
