import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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
import { createRecord, listActiveRecords, softDeleteRecord, updateRecord } from '@/db/repository';
import type { GymExerciseEntry, WorkoutRecord, WorkoutType } from '@/types/records';
import { formatDisplayDate, formatMinutesAsHoursMinutes, generateId, todayIsoDate } from '@/utils/date';
import { calculatePaceMinPerKm, calculateSpeedKmH, formatPace } from './fitnessUtils';
import { useToast } from '@/app/providers/ToastProvider';

const WORKOUT_TYPES: { value: WorkoutType; label: string }[] = [
  { value: 'running', label: 'Running' },
  { value: 'walking', label: 'Walking' },
  { value: 'gym', label: 'Gym' },
  { value: 'cycling', label: 'Cycling' },
  { value: 'swimming', label: 'Swimming' },
  { value: 'sports', label: 'Sports' },
  { value: 'custom', label: 'Custom Activity' },
];

export function WorkoutsTab() {
  const { showToast } = useToast();
  const [workouts, setWorkouts] = useState<WorkoutRecord[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<WorkoutRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkoutRecord | null>(null);

  const [type, setType] = useState<WorkoutType>('running');
  const [customLabel, setCustomLabel] = useState('');
  const [date, setDate] = useState(todayIsoDate());
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [distanceKm, setDistanceKm] = useState('');
  const [calories, setCalories] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState<GymExerciseEntry[]>([]);

  const loadWorkouts = useCallback(async () => {
    const rows = await listActiveRecords<WorkoutRecord>('workouts');
    rows.sort((a, b) => b.date.localeCompare(a.date));
    setWorkouts(rows);
  }, []);

  useEffect(() => {
    void loadWorkouts();
  }, [loadWorkouts]);

  const openNew = () => {
    setEditing(null);
    setType('running');
    setCustomLabel('');
    setDate(todayIsoDate());
    setDurationMinutes('30');
    setDistanceKm('');
    setCalories('');
    setLocation('');
    setNotes('');
    setExercises([{ id: generateId(), exercise: '', sets: 3, reps: 10, weightKg: 20 }]);
    setEditorOpen(true);
  };

  const openEdit = (w: WorkoutRecord) => {
    setEditing(w);
    setType(w.type);
    setCustomLabel(w.customLabel ?? '');
    setDate(w.date);
    setDurationMinutes(String(w.durationMinutes));
    setDistanceKm(w.distanceKm ? String(w.distanceKm) : '');
    setCalories(w.calories ? String(w.calories) : '');
    setLocation(w.location ?? '');
    setNotes(w.notes ?? '');
    setExercises(
      w.exercises && w.exercises.length > 0
        ? w.exercises
        : [{ id: generateId(), exercise: '', sets: 3, reps: 10, weightKg: 20 }]
    );
    setEditorOpen(true);
  };

  const parsedDuration = Number.parseFloat(durationMinutes);
  const parsedDistance = distanceKm ? Number.parseFloat(distanceKm) : undefined;
  const computedPace =
    type === 'running' || type === 'walking' || type === 'swimming'
      ? calculatePaceMinPerKm(parsedDistance, parsedDuration)
      : undefined;
  const computedSpeed =
    type === 'cycling' ? calculateSpeedKmH(parsedDistance, parsedDuration) : undefined;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedDuration) || parsedDuration <= 0) return;

    const validExercises =
      type === 'gym' ? exercises.filter((ex) => ex.exercise.trim() !== '') : undefined;

    const payload = {
      date,
      type,
      customLabel: type === 'custom' ? customLabel.trim() || 'Custom Workout' : undefined,
      durationMinutes: Math.round(parsedDuration),
      distanceKm: parsedDistance && Number.isFinite(parsedDistance) ? parsedDistance : undefined,
      paceMinPerKm: computedPace,
      speedKmH: computedSpeed,
      calories: calories ? Number.parseInt(calories, 10) : undefined,
      location: location.trim() || undefined,
      notes: notes.trim() || undefined,
      exercises: validExercises,
    };

    if (editing) {
      await updateRecord<WorkoutRecord>('workouts', editing.id, payload);
      showToast({ title: 'Workout updated', tone: 'success' });
    } else {
      await createRecord<WorkoutRecord>('workouts', payload);
      showToast({ title: 'Workout logged', tone: 'success' });
    }
    setEditorOpen(false);
    await loadWorkouts();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await softDeleteRecord('workouts', deleteTarget.id);
    setDeleteTarget(null);
    showToast({ title: 'Workout moved to Recycle Bin', tone: 'info' });
    await loadWorkouts();
  };

  const addExerciseRow = () => {
    setExercises((prev) => [
      ...prev,
      { id: generateId(), exercise: '', sets: 3, reps: 10, weightKg: 20 },
    ]);
  };

  const updateExercise = (id: string, patch: Partial<GymExerciseEntry>) => {
    setExercises((prev) => prev.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex)));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>Workouts & Activities</h2>
        <Button variant="primary" size="sm" onClick={openNew}>
          <Plus size={14} />
          Log Workout
        </Button>
      </div>

      {workouts.length === 0 ? (
        <EmptyState
          title="No workouts recorded yet"
          description="Log running, walking, gym sessions, cycling, swimming, sports, or custom workouts."
          actionLabel="Log First Workout"
          onAction={openNew}
        />
      ) : (
        <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
          {workouts.map((w) => (
            <Card key={w.id} style={{ padding: 'var(--space-4)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-sage)', fontWeight: 600 }}>
                    {formatDisplayDate(w.date)} · {(w.customLabel || w.type).toUpperCase()}
                  </div>
                  <div className="tabular-nums" style={{ fontWeight: 600, marginTop: 4 }}>
                    {formatMinutesAsHoursMinutes(w.durationMinutes)}
                    {w.distanceKm ? ` · ${w.distanceKm} km` : ''}
                    {w.paceMinPerKm ? ` · ${formatPace(w.paceMinPerKm)}` : ''}
                    {w.speedKmH ? ` · ${w.speedKmH} km/h` : ''}
                    {w.calories ? ` · ${w.calories} kcal` : ''}
                  </div>
                  {w.exercises && w.exercises.length > 0 ? (
                    <ul
                      style={{
                        margin: '6px 0 0',
                        paddingLeft: 18,
                        fontSize: 'var(--text-xs)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {w.exercises.map((ex) => (
                        <li key={ex.id}>
                          {ex.exercise}: {ex.sets}×{ex.reps} @ {ex.weightKg} kg
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {w.notes ? (
                    <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 4 }}>
                      {w.notes}
                    </p>
                  ) : null}
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(w)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label="Delete workout"
                    onClick={() => setDeleteTarget(w)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit Workout' : 'Log Workout'}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Select
              label="Workout Type"
              value={type}
              onChange={(e) => setType(e.target.value as WorkoutType)}
              options={WORKOUT_TYPES}
            />
            <DateInput label="Date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>

          {type === 'custom' ? (
            <Input
              label="Activity Name"
              placeholder="e.g., Rock Climbing"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              required
            />
          ) : null}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Input
              label="Duration (minutes)"
              type="number"
              min={1}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              required
            />
            {type === 'running' || type === 'walking' || type === 'cycling' || type === 'swimming' ? (
              <Input
                label="Distance (km)"
                type="number"
                step="0.01"
                min={0}
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
              />
            ) : (
              <Input
                label="Calories (optional)"
                type="number"
                min={0}
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
              />
            )}
          </div>

          {computedPace ? (
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-sage)' }}>
              Calculated pace: <strong>{formatPace(computedPace)}</strong>
            </div>
          ) : null}
          {computedSpeed ? (
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-sage)' }}>
              Calculated speed: <strong>{computedSpeed} km/h</strong>
            </div>
          ) : null}

          {type === 'gym' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="ui-field__label">Exercises</span>
                <Button type="button" variant="ghost" size="sm" onClick={addExerciseRow}>
                  + Add Exercise
                </Button>
              </div>
              {exercises.map((ex) => (
                <div
                  key={ex.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '2fr 1fr 1fr 1fr',
                    gap: 6,
                    alignItems: 'end',
                  }}
                >
                  <Input
                    label="Exercise"
                    placeholder="Bench Press"
                    value={ex.exercise}
                    onChange={(e) => updateExercise(ex.id, { exercise: e.target.value })}
                  />
                  <Input
                    label="Sets"
                    type="number"
                    min={1}
                    value={String(ex.sets)}
                    onChange={(e) => updateExercise(ex.id, { sets: Number(e.target.value) || 1 })}
                  />
                  <Input
                    label="Reps"
                    type="number"
                    min={1}
                    value={String(ex.reps)}
                    onChange={(e) => updateExercise(ex.id, { reps: Number(e.target.value) || 1 })}
                  />
                  <Input
                    label="kg"
                    type="number"
                    step="0.5"
                    min={0}
                    value={String(ex.weightKg)}
                    onChange={(e) => updateExercise(ex.id, { weightKg: Number(e.target.value) || 0 })}
                  />
                </div>
              ))}
            </div>
          ) : null}

          <Input label="Location (optional)" value={location} onChange={(e) => setLocation(e.target.value)} />
          <Textarea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} style={{ minHeight: 68 }} />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Workout
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Workout?"
        message="This workout will be moved to the 30-day Recycle Bin."
        confirmLabel="Move to Recycle Bin"
        destructive
      />
    </div>
  );
}
