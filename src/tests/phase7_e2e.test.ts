import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/database';
import {
  createRecord,
  listAllDeletedRecords,
  restoreRecord,
  softDeleteRecord,
  updateRecord,
} from '@/db/repository';
import { saveMediaAsset, getMediaBlob } from '@/services/mediaService';
import { createBackupArchive, restoreBackupArchive } from '@/services/exportService';
import { loadAllActiveSnapshot } from '@/services/recordsLoader';
import { computeYearHeatmap } from '@/modules/home/heatmapUtils';
import { calculateSleepMinutes } from '@/utils/date';
import type {
  ActivityRecord,
  BodyProgressRecord,
  BucketListItemRecord,
  CheckInRecord,
  FinanceAccountRecord,
  FinanceTransactionRecord,
  GoalRecord,
  HabitCompletionRecord,
  HabitRecord,
  MemoryRecord,
  PlaceRecord,
  PlaceVisitRecord,
  SleepRecord,
  TaskRecord,
  WorkoutRecord,
} from '@/types/records';

describe('Phase 7: Full January 1, 2027 End-to-End Acceptance Test', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it('completes the full Jan 1 workflow, heatmap reflection, recycle bin, and backup/restore', async () => {
    const jan1 = '2027-01-01';

    // 1. Morning check-in
    await createRecord<CheckInRecord>('checkIns', {
      date: jan1,
      period: 'morning',
      mood: 5,
      energy: 4,
      intention: 'Begin 2027 intentionally',
    });

    // 2. Daily photo + diary video + Memory
    const photoAsset = await saveMediaAsset({
      file: new Blob(['jan1-photo'], { type: 'image/jpeg' }),
      fileName: 'jan1.jpg',
      date: jan1,
      parentModule: 'memory',
      parentId: 'mem-jan1',
    });
    const videoAsset = await saveMediaAsset({
      file: new Blob(['jan1-diary-video'], { type: 'video/webm' }),
      fileName: 'diary-jan1.webm',
      date: jan1,
      parentModule: 'memory',
      parentId: 'diary-jan1',
      role: 'diary',
    });
    await createRecord<MemoryRecord>('memories', {
      id: 'mem-jan1',
      date: jan1,
      title: 'New Year Morning',
      people: [],
      tags: ['2027'],
      favourite: true,
      isDiaryClip: false,
      mediaIds: [photoAsset.id],
    });
    await createRecord<MemoryRecord>('memories', {
      id: 'diary-jan1',
      date: jan1,
      title: 'Day 1 Clip',
      people: [],
      tags: [],
      favourite: false,
      isDiaryClip: true,
      mediaIds: [videoAsset.id],
    });

    // 3. Activity
    await createRecord<ActivityRecord>('activities', {
      date: jan1,
      title: 'Planning 2027',
      category: 'Personal',
      durationMinutes: 45,
    });

    // 4. Task add & complete
    const task = await createRecord<TaskRecord>('tasks', {
      date: jan1,
      title: 'Set up 2K27 archive',
      priority: 'high',
      dueDate: jan1,
      completed: false,
      subtasks: [],
      recurrence: 'none',
      tags: [],
    });
    await updateRecord<TaskRecord>('tasks', task.id, { completed: true });

    // 5. Habit add & complete
    const habit = await createRecord<HabitRecord>('habits', {
      date: jan1,
      name: 'Hydrate',
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      archived: false,
    });
    await createRecord<HabitCompletionRecord>('habitCompletions', {
      date: jan1,
      habitId: habit.id,
      completed: true,
    });

    // 6. Workout & Sleep
    await createRecord<WorkoutRecord>('workouts', {
      date: jan1,
      type: 'running',
      durationMinutes: 30,
      distanceKm: 5,
      paceMinPerKm: 6,
    });
    await createRecord<SleepRecord>('sleepRecords', {
      date: jan1,
      bedtime: '23:30',
      wakeTime: '07:00',
      durationMinutes: calculateSleepMinutes('23:30', '07:00'),
      quality: 4,
    });

    // 7. Body-progress baseline with measurement & photo
    const frontPhoto = await saveMediaAsset({
      file: new Blob(['front-baseline'], { type: 'image/jpeg' }),
      fileName: 'front.jpg',
      date: jan1,
      parentModule: 'body_progress',
      parentId: 'bp-jan1',
      role: 'front',
    });
    await createRecord<BodyProgressRecord>('bodyProgress', {
      id: 'bp-jan1',
      date: jan1,
      isBaseline: true,
      weightKg: 70,
      waistCm: 79,
      customMeasurements: [],
      frontMediaId: frontPhoto.id,
    });

    // 8. Finance account & transaction
    const acc = await createRecord<FinanceAccountRecord>('financeAccounts', {
      date: jan1,
      name: 'Primary Account',
      type: 'checking',
      openingBalance: 5000,
      isPrimary: true,
      currency: 'INR',
    });
    await createRecord<FinanceTransactionRecord>('financeTransactions', {
      date: jan1,
      type: 'expense',
      amount: 250,
      category: 'Food & Dining',
      accountId: acc.id,
      description: 'New Year coffee',
    });

    // 9. Annual goal & Bucket List
    await createRecord<GoalRecord>('goals', {
      date: jan1,
      title: 'Read 12 books',
      status: 'in_progress',
    });
    await createRecord<BucketListItemRecord>('bucketItems', {
      date: jan1,
      slotNumber: 1,
      title: 'Learn to surf',
      status: 'pending',
      mediaIds: [],
    });

    // 10. Place & Visit
    const place = await createRecord<PlaceRecord>('places', {
      date: jan1,
      country: 'India',
      city: 'Bengaluru',
      placeName: 'Cubbon Park',
    });
    await createRecord<PlaceVisitRecord>('placeVisits', {
      date: jan1,
      placeId: place.id,
      experience: 'Morning run in the park',
      mediaIds: [],
    });

    // 11. Verify Timeline / Heatmap snapshot
    const snapshot = await loadAllActiveSnapshot();
    const heatmap = computeYearHeatmap(2027, snapshot);
    const jan1Cell = heatmap.days.find((d) => d.date === jan1);
    expect(jan1Cell).toBeDefined();
    expect(jan1Cell!.level).toBe(4);
    expect(heatmap.activeDays).toBe(1);

    // 12. Verify Recycle Bin soft-delete & restore
    await softDeleteRecord('goals', snapshot.goals[0]!.id);
    expect(await listAllDeletedRecords()).toHaveLength(1);
    await restoreRecord('goals', snapshot.goals[0]!.id);
    expect(await listAllDeletedRecords()).toHaveLength(0);

    // 13. Export & Restore into fresh DB
    const archive = await createBackupArchive();
    expect(archive.mediaBlobs).toHaveLength(3);

    await db.delete();
    await db.open();
    const restored = await restoreBackupArchive(archive);
    expect(restored.restoredMedia).toBe(3);

    const restoredPhoto = await getMediaBlob(frontPhoto.id);
    expect(restoredPhoto).not.toBeNull();

    const afterRestore = await loadAllActiveSnapshot();
    expect(afterRestore.checkIns).toHaveLength(1);
    expect(afterRestore.memories).toHaveLength(2);
    expect(afterRestore.workouts).toHaveLength(1);
    expect(afterRestore.bodyProgress).toHaveLength(1);
    expect(afterRestore.goals).toHaveLength(1);
    expect(afterRestore.bucketItems).toHaveLength(1);
    expect(afterRestore.placeVisits).toHaveLength(1);
  });
});
