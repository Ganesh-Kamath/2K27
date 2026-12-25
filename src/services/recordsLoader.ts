import { listActiveRecords } from '@/db/repository';
import type { AllModuleRecords } from '@/modules/home/heatmapUtils';
import type {
  ActivityRecord,
  BodyProgressRecord,
  BucketListItemRecord,
  CheckInRecord,
  FinanceTransactionRecord,
  GoalRecord,
  HabitCompletionRecord,
  HabitRecord,
  MemoryRecord,
  PlaceVisitRecord,
  SleepRecord,
  TaskRecord,
  WorkoutRecord,
} from '@/types/records';

export interface FullSnapshot extends AllModuleRecords {
  habits: HabitRecord[];
  goals: GoalRecord[];
  bucketItems: BucketListItemRecord[];
}

export async function loadAllActiveSnapshot(): Promise<FullSnapshot> {
  const [
    checkIns,
    memories,
    workouts,
    sleepRecords,
    bodyProgress,
    activities,
    tasks,
    habits,
    habitCompletions,
    financeTransactions,
    placeVisits,
    goals,
    bucketItems,
  ] = await Promise.all([
    listActiveRecords<CheckInRecord>('checkIns'),
    listActiveRecords<MemoryRecord>('memories'),
    listActiveRecords<WorkoutRecord>('workouts'),
    listActiveRecords<SleepRecord>('sleepRecords'),
    listActiveRecords<BodyProgressRecord>('bodyProgress'),
    listActiveRecords<ActivityRecord>('activities'),
    listActiveRecords<TaskRecord>('tasks'),
    listActiveRecords<HabitRecord>('habits'),
    listActiveRecords<HabitCompletionRecord>('habitCompletions'),
    listActiveRecords<FinanceTransactionRecord>('financeTransactions'),
    listActiveRecords<PlaceVisitRecord>('placeVisits'),
    listActiveRecords<GoalRecord>('goals'),
    listActiveRecords<BucketListItemRecord>('bucketItems'),
  ]);

  return {
    checkIns,
    memories,
    workouts,
    sleepRecords,
    bodyProgress,
    activities,
    tasks,
    habits,
    habitCompletions,
    financeTransactions,
    placeVisits,
    goals,
    bucketItems,
  };
}
