import { useCallback, useEffect, useState } from 'react';
import { Award, Plus, Target, Trash2 } from 'lucide-react';
import { Button, Card, CardHeader, Dialog, EmptyState, Input, Select } from '@/components/ui';
import { createRecord, listActiveRecords, softDeleteRecord } from '@/db/repository';
import type {
  BodyProgressRecord,
  FitnessTargetMetric,
  FitnessTargetRecord,
  WorkoutRecord,
} from '@/types/records';
import { formatDisplayDate, todayIsoDate } from '@/utils/date';
import { derivePersonalRecords, formatPace } from './fitnessUtils';
import { useToast } from '@/app/providers/ToastProvider';

export function TargetsAndPRsTab() {
  const { showToast } = useToast();
  const [targets, setTargets] = useState<FitnessTargetRecord[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutRecord[]>([]);
  const [latestWeight, setLatestWeight] = useState<number | undefined>();
  const [open, setOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [metric, setMetric] = useState<FitnessTargetMetric>('weekly_run_km');
  const [targetValue, setTargetValue] = useState('20');
  const [unit, setUnit] = useState('km');

  const loadAll = useCallback(async () => {
    const [t, w, b] = await Promise.all([
      listActiveRecords<FitnessTargetRecord>('fitnessTargets'),
      listActiveRecords<WorkoutRecord>('workouts'),
      listActiveRecords<BodyProgressRecord>('bodyProgress'),
    ]);
    setTargets(t);
    setWorkouts(w);
    const withWeight = b
      .filter((x) => x.weightKg !== undefined)
      .sort((a, c) => c.date.localeCompare(a.date));
    setLatestWeight(withWeight[0]?.weightKg);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const prs = derivePersonalRecords(workouts);

  const computeActual = (target: FitnessTargetRecord): number | null => {
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    const weekAgoIso = todayIsoDate(weekAgo);
    const recentWorkouts = workouts.filter((w) => w.date >= weekAgoIso);

    if (target.metric === 'weekly_run_km') {
      return Number(
        recentWorkouts
          .filter((w) => w.type === 'running')
          .reduce((sum, w) => sum + (w.distanceKm ?? 0), 0)
          .toFixed(1)
      );
    }
    if (target.metric === 'weekly_workouts') {
      return recentWorkouts.length;
    }
    if (target.metric === 'weekly_active_minutes') {
      return recentWorkouts.reduce((sum, w) => sum + w.durationMinutes, 0);
    }
    if (target.metric === 'target_weight_kg') {
      return latestWeight ?? null;
    }
    return target.currentManualValue ?? null;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number.parseFloat(targetValue);
    if (!title.trim() || !Number.isFinite(val)) return;
    await createRecord<FitnessTargetRecord>('fitnessTargets', {
      date: todayIsoDate(),
      title: title.trim(),
      metric,
      targetValue: val,
      unit: unit.trim() || 'units',
    });
    setOpen(false);
    setTitle('');
    showToast({ title: 'Fitness target added', tone: 'success' });
    await loadAll();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>Fitness Targets</h2>
        <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
          <Plus size={14} />
          Add Target
        </Button>
      </div>

      {targets.length === 0 ? (
        <EmptyState
          icon={<Target size={20} />}
          title="No fitness targets set"
          description="Set measurable targets for weekly running distance, workout frequency, active minutes, or target weight."
          actionLabel="Add Target"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 'var(--space-3)' }}>
          {targets.map((t) => {
            const actual = computeActual(t);
            return (
              <Card key={t.id} style={{ padding: 'var(--space-4)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{t.title}</div>
                    <div className="tabular-nums" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent-sage)', marginTop: 4 }}>
                      {actual !== null ? `${actual} / ${t.targetValue} ${t.unit}` : `Target: ${t.targetValue} ${t.unit} (no logs yet)`}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label="Delete target"
                    onClick={async () => {
                      await softDeleteRecord('fitnessTargets', t.id);
                      await loadAll();
                    }}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card>
        <CardHeader
          title="Personal Records"
          subtitle="Derived strictly from your recorded workouts."
          action={<Award size={18} color="var(--accent-gold)" />}
        />
        {workouts.length === 0 ? (
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>
            Log workouts to automatically derive your personal bests.
          </p>
        ) : (
          <div className="tabular-nums" style={{ display: 'grid', gap: 'var(--space-2)', fontSize: 'var(--text-sm)' }}>
            {prs.fastestRunPace ? (
              <div>
                Fastest Running Pace: <strong>{formatPace(prs.fastestRunPace.value)}</strong> ({formatDisplayDate(prs.fastestRunPace.date)})
              </div>
            ) : null}
            {prs.longestRunDistance ? (
              <div>
                Longest Run: <strong>{prs.longestRunDistance.value} km</strong> ({formatDisplayDate(prs.longestRunDistance.date)})
              </div>
            ) : null}
            {prs.longestWorkoutDuration ? (
              <div>
                Longest Workout: <strong>{prs.longestWorkoutDuration.value} min</strong> ({prs.longestWorkoutDuration.type}, {formatDisplayDate(prs.longestWorkoutDuration.date)})
              </div>
            ) : null}
            {prs.topGymLifts.map((lift) => (
              <div key={lift.exercise}>
                {lift.exercise}: <strong>{lift.weightKg} kg × {lift.reps}</strong> ({formatDisplayDate(lift.date)})
              </div>
            ))}
          </div>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="New Fitness Target">
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <Input label="Title" placeholder="Weekly Running Distance" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <Select
            label="Metric"
            value={metric}
            onChange={(e) => setMetric(e.target.value as FitnessTargetMetric)}
            options={[
              { value: 'weekly_run_km', label: 'Weekly Running Distance (km)' },
              { value: 'weekly_workouts', label: 'Weekly Workout Frequency' },
              { value: 'weekly_active_minutes', label: 'Weekly Active Minutes' },
              { value: 'target_weight_kg', label: 'Target Weight (kg)' },
              { value: 'daily_steps', label: 'Daily Steps (manual)' },
              { value: 'custom', label: 'Custom Goal' },
            ]}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Input label="Target Value" type="number" step="0.1" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} required />
            <Input label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} required />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Target</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
