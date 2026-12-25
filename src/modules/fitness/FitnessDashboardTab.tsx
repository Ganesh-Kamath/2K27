import { useEffect, useState } from 'react';
import { Card, CardHeader, EmptyState } from '@/components/ui';
import { SimpleLineChart } from '@/components/SimpleLineChart';
import { listActiveRecords } from '@/db/repository';
import type { BodyProgressRecord, SleepRecord, WorkoutRecord } from '@/types/records';
import { formatDisplayDate, formatMinutesAsHoursMinutes } from '@/utils/date';

export function FitnessDashboardTab() {
  const [workouts, setWorkouts] = useState<WorkoutRecord[]>([]);
  const [body, setBody] = useState<BodyProgressRecord[]>([]);
  const [sleep, setSleep] = useState<SleepRecord[]>([]);

  useEffect(() => {
    async function load() {
      const [w, b, s] = await Promise.all([
        listActiveRecords<WorkoutRecord>('workouts'),
        listActiveRecords<BodyProgressRecord>('bodyProgress'),
        listActiveRecords<SleepRecord>('sleepRecords'),
      ]);
      w.sort((a, c) => a.date.localeCompare(c.date));
      b.sort((a, c) => a.date.localeCompare(c.date));
      s.sort((a, c) => a.date.localeCompare(c.date));
      setWorkouts(w);
      setBody(b);
      setSleep(s);
    }
    void load();
  }, []);

  if (workouts.length === 0 && body.length === 0 && sleep.length === 0) {
    return (
      <EmptyState
        title="No fitness records yet"
        description="Log a workout, sleep entry, or January 1 body baseline to populate your Fitness Dashboard."
      />
    );
  }

  const totalMinutes = workouts.reduce((sum, w) => sum + w.durationMinutes, 0);
  const totalDistance = workouts.reduce((sum, w) => sum + (w.distanceKm ?? 0), 0);

  const weightPoints = body
    .filter((b) => b.weightKg !== undefined)
    .map((b) => ({ label: formatDisplayDate(b.date), value: b.weightKg! }));

  const durationPoints = workouts
    .slice(-14)
    .map((w) => ({ label: formatDisplayDate(w.date), value: w.durationMinutes }));

  return (
    <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: 'var(--space-3)',
        }}
      >
        <Card style={{ padding: 'var(--space-4)' }}>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Total Workouts</div>
          <div className="tabular-nums" style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>
            {workouts.length}
          </div>
        </Card>
        <Card style={{ padding: 'var(--space-4)' }}>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Active Time</div>
          <div className="tabular-nums" style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>
            {formatMinutesAsHoursMinutes(totalMinutes)}
          </div>
        </Card>
        <Card style={{ padding: 'var(--space-4)' }}>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Total Distance</div>
          <div className="tabular-nums" style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>
            {totalDistance.toFixed(1)} km
          </div>
        </Card>
        <Card style={{ padding: 'var(--space-4)' }}>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Sleep Logs</div>
          <div className="tabular-nums" style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>
            {sleep.length}
          </div>
        </Card>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 'var(--space-4)',
        }}
      >
        <Card>
          <CardHeader title="Workout Duration Trend" subtitle="Minutes per session" />
          <SimpleLineChart points={durationPoints} unit="min" />
        </Card>
        <Card>
          <CardHeader title="Weight History" subtitle="From Body Progress entries" />
          <SimpleLineChart points={weightPoints} unit="kg" accentColor="var(--accent-gold)" />
        </Card>
      </div>
    </div>
  );
}
