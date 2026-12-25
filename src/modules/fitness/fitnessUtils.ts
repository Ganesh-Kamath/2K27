import type { WorkoutRecord } from '@/types/records';

export function calculatePaceMinPerKm(distanceKm?: number, durationMinutes?: number): number | undefined {
  if (!distanceKm || !durationMinutes || distanceKm <= 0 || durationMinutes <= 0) {
    return undefined;
  }
  return Number((durationMinutes / distanceKm).toFixed(2));
}

export function calculateSpeedKmH(distanceKm?: number, durationMinutes?: number): number | undefined {
  if (!distanceKm || !durationMinutes || distanceKm <= 0 || durationMinutes <= 0) {
    return undefined;
  }
  return Number((distanceKm / (durationMinutes / 60)).toFixed(2));
}

export function formatPace(paceMinPerKm?: number): string {
  if (!paceMinPerKm || !Number.isFinite(paceMinPerKm)) return '—';
  const mins = Math.floor(paceMinPerKm);
  const secs = Math.round((paceMinPerKm - mins) * 60);
  return `${mins}:${String(secs).padStart(2, '0')} /km`;
}

export interface DerivedPersonalRecords {
  fastestRunPace?: { value: number; date: string };
  longestRunDistance?: { value: number; date: string };
  longestWorkoutDuration?: { value: number; type: string; date: string };
  topGymLifts: { exercise: string; weightKg: number; reps: number; date: string }[];
}

export function derivePersonalRecords(workouts: WorkoutRecord[]): DerivedPersonalRecords {
  let fastestRunPace: { value: number; date: string } | undefined;
  let longestRunDistance: { value: number; date: string } | undefined;
  let longestWorkoutDuration: { value: number; type: string; date: string } | undefined;
  const gymMap = new Map<string, { exercise: string; weightKg: number; reps: number; date: string }>();

  for (const w of workouts) {
    if (!longestWorkoutDuration || w.durationMinutes > longestWorkoutDuration.value) {
      longestWorkoutDuration = {
        value: w.durationMinutes,
        type: w.customLabel || w.type,
        date: w.date,
      };
    }

    if (w.type === 'running') {
      const pace = w.paceMinPerKm ?? calculatePaceMinPerKm(w.distanceKm, w.durationMinutes);
      if (pace && (!fastestRunPace || pace < fastestRunPace.value)) {
        fastestRunPace = { value: pace, date: w.date };
      }
      if (w.distanceKm && (!longestRunDistance || w.distanceKm > longestRunDistance.value)) {
        longestRunDistance = { value: w.distanceKm, date: w.date };
      }
    }

    if (w.type === 'gym' && w.exercises) {
      for (const ex of w.exercises) {
        const key = ex.exercise.trim().toLowerCase();
        if (!key) continue;
        const existing = gymMap.get(key);
        if (!existing || ex.weightKg > existing.weightKg) {
          gymMap.set(key, {
            exercise: ex.exercise.trim(),
            weightKg: ex.weightKg,
            reps: ex.reps,
            date: w.date,
          });
        }
      }
    }
  }

  return {
    fastestRunPace,
    longestRunDistance,
    longestWorkoutDuration,
    topGymLifts: Array.from(gymMap.values()).sort((a, b) => b.weightKg - a.weightKg),
  };
}
