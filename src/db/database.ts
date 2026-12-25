import Dexie, { type Table } from 'dexie';
import type {
  ActiveTimerState,
  ActivityRecord,
  AppSettingRecord,
  BodyProgressRecord,
  BucketListItemRecord,
  CheckInRecord,
  FinanceAccountRecord,
  FinanceTransactionRecord,
  FitnessTargetRecord,
  GoalRecord,
  HabitCompletionRecord,
  HabitRecord,
  MediaAssetRecord,
  MediaBlobRecord,
  MemoryRecord,
  NotificationRecord,
  PlaceRecord,
  PlaceVisitRecord,
  RecurringRuleRecord,
  SleepRecord,
  SyncQueueItem,
  TaskRecord,
  WorkoutRecord,
} from '@/types/records';

export class TwoK27Database extends Dexie {
  checkIns!: Table<CheckInRecord, string>;
  activities!: Table<ActivityRecord, string>;
  activeTimers!: Table<ActiveTimerState, string>;
  tasks!: Table<TaskRecord, string>;
  habits!: Table<HabitRecord, string>;
  habitCompletions!: Table<HabitCompletionRecord, string>;
  memories!: Table<MemoryRecord, string>;
  workouts!: Table<WorkoutRecord, string>;
  bodyProgress!: Table<BodyProgressRecord, string>;
  sleepRecords!: Table<SleepRecord, string>;
  fitnessTargets!: Table<FitnessTargetRecord, string>;
  financeAccounts!: Table<FinanceAccountRecord, string>;
  financeTransactions!: Table<FinanceTransactionRecord, string>;
  recurringRules!: Table<RecurringRuleRecord, string>;
  goals!: Table<GoalRecord, string>;
  bucketItems!: Table<BucketListItemRecord, string>;
  places!: Table<PlaceRecord, string>;
  placeVisits!: Table<PlaceVisitRecord, string>;
  mediaAssets!: Table<MediaAssetRecord, string>;
  mediaBlobs!: Table<MediaBlobRecord, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  settings!: Table<AppSettingRecord, string>;
  notifications!: Table<NotificationRecord, string>;

  constructor(name = '2k27_database') {
    super(name);

    this.version(1).stores({
      checkIns: 'id, date, year, period, deletedAt, syncStatus',
      activities: 'id, date, year, category, deletedAt, syncStatus',
      activeTimers: 'id',
      tasks: 'id, date, year, dueDate, completed, priority, deletedAt, syncStatus',
      habits: 'id, date, year, archived, deletedAt, syncStatus',
      habitCompletions: 'id, date, year, habitId, deletedAt, syncStatus',
      memories: 'id, date, year, favourite, isDiaryClip, deletedAt, syncStatus',
      workouts: 'id, date, year, type, deletedAt, syncStatus',
      bodyProgress: 'id, date, year, isBaseline, deletedAt, syncStatus',
      sleepRecords: 'id, date, year, deletedAt, syncStatus',
      fitnessTargets: 'id, date, year, metric, deletedAt, syncStatus',
      financeAccounts: 'id, date, year, isPrimary, deletedAt, syncStatus',
      financeTransactions: 'id, date, year, type, category, accountId, deletedAt, syncStatus',
      recurringRules: 'id, date, year, nextDueDate, active, deletedAt, syncStatus',
      goals: 'id, date, year, status, deadline, deletedAt, syncStatus',
      bucketItems: 'id, slotNumber, status, deletedAt, syncStatus',
      places: 'id, country, city, deletedAt, syncStatus',
      placeVisits: 'id, placeId, date, year, deletedAt, syncStatus',
      mediaAssets: 'id, date, year, parentModule, parentId, deletedAt, syncStatus',
      mediaBlobs: 'id',
      syncQueue: 'id, table, recordId, updatedAt, attempts',
      settings: 'key, updatedAt',
      notifications: 'id, read, createdAt, category',
    });

    // Version 2: Adds timelineVisible index on key chronological tables while preserving all v1 records.
    this.version(2)
      .stores({
        checkIns: 'id, date, year, period, deletedAt, syncStatus, timelineVisible',
        activities: 'id, date, year, category, deletedAt, syncStatus, timelineVisible',
        memories: 'id, date, year, favourite, isDiaryClip, deletedAt, syncStatus, timelineVisible',
        workouts: 'id, date, year, type, deletedAt, syncStatus, timelineVisible',
        placeVisits: 'id, placeId, date, year, deletedAt, syncStatus, timelineVisible',
      })
      .upgrade(async (tx) => {
        const markVisible = async (tableName: string) => {
          await tx
            .table(tableName)
            .toCollection()
            .modify((record: { timelineVisible?: boolean }) => {
              if (record.timelineVisible === undefined) {
                record.timelineVisible = true;
              }
            });
        };
        await Promise.all([
          markVisible('checkIns'),
          markVisible('activities'),
          markVisible('memories'),
          markVisible('workouts'),
          markVisible('placeVisits'),
        ]);
      });
  }
}

export const db = new TwoK27Database();
