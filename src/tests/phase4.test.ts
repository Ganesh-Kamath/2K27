import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/database';
import { createRecord, listActiveRecords } from '@/db/repository';
import { calculateSleepMinutes } from '@/utils/date';
import {
  calculatePaceMinPerKm,
  calculateSpeedKmH,
  derivePersonalRecords,
} from '@/modules/fitness/fitnessUtils';
import type { BodyProgressRecord, WorkoutRecord } from '@/types/records';

describe('Phase 4: Fitness, Body Progress & Sleep', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it('calculates running pace, cycling speed, and midnight-crossing sleep duration accurately', () => {
    expect(calculatePaceMinPerKm(5, 25)).toBe(5);
    expect(calculateSpeedKmH(20, 60)).toBe(20);
    expect(calculateSleepMinutes('23:15', '07:00')).toBe(465);
    expect(calculateSleepMinutes('01:00', '08:30')).toBe(450);
  });

  it('derives personal records strictly from recorded workouts and persists body baseline', async () => {
    const w1 = await createRecord<WorkoutRecord>('workouts', {
      date: '2027-01-01',
      type: 'running',
      durationMinutes: 30,
      distanceKm: 6,
      paceMinPerKm: 5,
    });
    const w2 = await createRecord<WorkoutRecord>('workouts', {
      date: '2027-01-03',
      type: 'gym',
      durationMinutes: 55,
      exercises: [{ id: 'e1', exercise: 'Squat', sets: 3, reps: 5, weightKg: 100 }],
    });

    const prs = derivePersonalRecords([w1, w2]);
    expect(prs.fastestRunPace?.value).toBe(5);
    expect(prs.longestRunDistance?.value).toBe(6);
    expect(prs.topGymLifts[0]?.exercise).toBe('Squat');
    expect(prs.topGymLifts[0]?.weightKg).toBe(100);

    await createRecord<BodyProgressRecord>('bodyProgress', {
      date: '2027-01-01',
      isBaseline: true,
      weightKg: 72.5,
      waistCm: 80,
      customMeasurements: [],
    });

    const sessions = await listActiveRecords<BodyProgressRecord>('bodyProgress');
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.isBaseline).toBe(true);
  });
});
