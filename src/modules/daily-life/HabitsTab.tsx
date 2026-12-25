import { useCallback, useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Button, Card, ConfirmDialog, Dialog, EmptyState, Input } from '@/components/ui';
import { createRecord, listActiveRecords, softDeleteRecord } from '@/db/repository';
import type { HabitCompletionRecord, HabitRecord } from '@/types/records';
import { addDaysToIsoDate } from '@/utils/date';
import { useToast } from '@/app/providers/ToastProvider';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function computeHabitStreak(habitId: string, completions: HabitCompletionRecord[], upToDate: string): number {
  const completedDates = new Set(
    completions.filter((c) => c.habitId === habitId && c.completed).map((c) => c.date)
  );
  let streak = 0;
  let cursor = upToDate;
  while (completedDates.has(cursor)) {
    streak += 1;
    cursor = addDaysToIsoDate(cursor, -1);
  }
  return streak;
}

export function HabitsTab({ date }: { date: string }) {
  const { showToast } = useToast();
  const [habits, setHabits] = useState<HabitRecord[]>([]);
  const [completions, setCompletions] = useState<HabitCompletionRecord[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [scheduleDays, setScheduleDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [deleteTarget, setDeleteTarget] = useState<HabitRecord | null>(null);

  const loadHabits = useCallback(async () => {
    const [habitRows, completionRows] = await Promise.all([
      listActiveRecords<HabitRecord>('habits'),
      listActiveRecords<HabitCompletionRecord>('habitCompletions'),
    ]);
    setHabits(habitRows.filter((h) => !h.archived));
    setCompletions(completionRows);
  }, []);

  useEffect(() => {
    void loadHabits();
  }, [loadHabits]);

  const toggleDaySelection = (dayIdx: number) => {
    setScheduleDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort()
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createRecord<HabitRecord>('habits', {
      date,
      name: name.trim(),
      description: description.trim() || undefined,
      scheduleDays: scheduleDays.length > 0 ? scheduleDays : [0, 1, 2, 3, 4, 5, 6],
      archived: false,
    });
    setName('');
    setDescription('');
    setEditorOpen(false);
    showToast({ title: 'Habit added', tone: 'success' });
    await loadHabits();
  };

  const toggleCompletion = async (habit: HabitRecord) => {
    const existing = completions.find(
      (c) => c.habitId === habit.id && c.date === date && c.completed
    );
    if (existing) {
      await softDeleteRecord('habitCompletions', existing.id);
    } else {
      await createRecord<HabitCompletionRecord>('habitCompletions', {
        date,
        habitId: habit.id,
        completed: true,
      });
    }
    await loadHabits();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await softDeleteRecord('habits', deleteTarget.id);
    setDeleteTarget(null);
    showToast({ title: 'Habit moved to Recycle Bin', tone: 'info' });
    await loadHabits();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>Habits</h2>
        <Button variant="primary" size="sm" onClick={() => setEditorOpen(true)}>
          <Plus size={14} />
          New Habit
        </Button>
      </div>

      {habits.length === 0 ? (
        <EmptyState
          title="No habits configured"
          description="Track lightweight daily or scheduled habits without XP or forced gamification."
          actionLabel="Create Habit"
          onAction={() => setEditorOpen(true)}
        />
      ) : (
        <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
          {habits.map((habit) => {
            const doneToday = completions.some(
              (c) => c.habitId === habit.id && c.date === date && c.completed
            );
            const streak = computeHabitStreak(habit.id, completions, date);
            const totalDone = completions.filter((c) => c.habitId === habit.id && c.completed).length;

            return (
              <Card key={habit.id} style={{ padding: 'var(--space-4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Button
                      variant={doneToday ? 'sage' : 'secondary'}
                      size="sm"
                      iconOnly
                      onClick={() => void toggleCompletion(habit)}
                      aria-label={doneToday ? `Unmark ${habit.name}` : `Complete ${habit.name}`}
                    >
                      <Check size={16} />
                    </Button>
                    <div>
                      <div style={{ fontWeight: 600 }}>{habit.name}</div>
                      <div className="tabular-nums" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                        Streak: {streak}d · Total completions: {totalDone}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label="Delete habit"
                    onClick={() => setDeleteTarget(habit)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={editorOpen} onClose={() => setEditorOpen(false)} title="New Habit">
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <Input label="Habit Name" placeholder="Read 20 minutes" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input
            label="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="ui-field">
            <span className="ui-field__label">Schedule Days</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {DAY_LABELS.map((label, idx) => (
                <Button
                  key={label}
                  type="button"
                  size="sm"
                  variant={scheduleDays.includes(idx) ? 'primary' : 'secondary'}
                  onClick={() => toggleDaySelection(idx)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Habit
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Habit?"
        message="This habit will be moved to the 30-day Recycle Bin."
        confirmLabel="Move to Recycle Bin"
        destructive
      />
    </div>
  );
}
