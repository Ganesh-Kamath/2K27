import { useEffect, useState } from 'react';
import { Card, CardHeader, EmptyState } from '@/components/ui';
import { listRecordsByDate } from '@/db/repository';
import type {
  ActivityRecord,
  CheckInRecord,
  HabitCompletionRecord,
  MemoryRecord,
  SleepRecord,
  TaskRecord,
  WorkoutRecord,
} from '@/types/records';
import { formatDisplayDate, formatMinutesAsHoursMinutes } from '@/utils/date';

export function DailySummaryTab({ date }: { date: string }) {
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [habitCompletions, setHabitCompletions] = useState<HabitCompletionRecord[]>([]);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutRecord[]>([]);
  const [sleepRecords, setSleepRecords] = useState<SleepRecord[]>([]);

  useEffect(() => {
    async function load() {
      const [c, a, t, h, m, w, s] = await Promise.all([
        listRecordsByDate<CheckInRecord>('checkIns', date),
        listRecordsByDate<ActivityRecord>('activities', date),
        listRecordsByDate<TaskRecord>('tasks', date),
        listRecordsByDate<HabitCompletionRecord>('habitCompletions', date),
        listRecordsByDate<MemoryRecord>('memories', date),
        listRecordsByDate<WorkoutRecord>('workouts', date),
        listRecordsByDate<SleepRecord>('sleepRecords', date),
      ]);
      setCheckIns(c);
      setActivities(a);
      setTasks(t);
      setHabitCompletions(h.filter((x) => x.completed));
      setMemories(m);
      setWorkouts(w);
      setSleepRecords(s);
    }
    void load();
  }, [date]);

  const totalRecords =
    checkIns.length +
    activities.length +
    tasks.length +
    habitCompletions.length +
    memories.length +
    workouts.length +
    sleepRecords.length;

  if (totalRecords === 0) {
    return (
      <EmptyState
        title={`No records for ${formatDisplayDate(date)}`}
        description="Your daily summary is built strictly from real check-ins, activities, tasks, habits, fitness, and moments."
      />
    );
  }

  const totalActivityMinutes = activities.reduce((sum, a) => sum + (a.durationMinutes ?? 0), 0);
  const completedTasks = tasks.filter((t) => t.completed).length;
  const totalWorkoutMinutes = workouts.reduce((sum, w) => sum + w.durationMinutes, 0);
  const totalSleepMinutes = sleepRecords.reduce((sum, s) => sum + s.durationMinutes, 0);

  return (
    <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
      <Card>
        <CardHeader
          title={`Factual Summary · ${formatDisplayDate(date)}`}
          subtitle="Derived directly from your stored records."
        />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: 'var(--space-3)',
          }}
        >
          <div style={{ padding: 'var(--space-3)', backgroundColor: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Check-ins</div>
            <div className="tabular-nums" style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>
              {checkIns.length} / 2
            </div>
          </div>
          <div style={{ padding: 'var(--space-3)', backgroundColor: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Activities</div>
            <div className="tabular-nums" style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>
              {activities.length} ({formatMinutesAsHoursMinutes(totalActivityMinutes)})
            </div>
          </div>
          <div style={{ padding: 'var(--space-3)', backgroundColor: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Tasks</div>
            <div className="tabular-nums" style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>
              {completedTasks} / {tasks.length} done
            </div>
          </div>
          <div style={{ padding: 'var(--space-3)', backgroundColor: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Habits & Moments</div>
            <div className="tabular-nums" style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>
              {habitCompletions.length} habits · {memories.length} moments
            </div>
          </div>
          <div style={{ padding: 'var(--space-3)', backgroundColor: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Fitness & Sleep</div>
            <div className="tabular-nums" style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>
              {workouts.length} workouts ({formatMinutesAsHoursMinutes(totalWorkoutMinutes)})
              {sleepRecords.length > 0 ? ` · ${formatMinutesAsHoursMinutes(totalSleepMinutes)} sleep` : ''}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
