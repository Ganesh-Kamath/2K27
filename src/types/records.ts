export type SyncStatus = 'local' | 'pending' | 'synced' | 'failed';

export type ModuleName =
  | 'check_in'
  | 'activity'
  | 'task'
  | 'habit'
  | 'habit_completion'
  | 'memory'
  | 'workout'
  | 'body_progress'
  | 'sleep'
  | 'fitness_target'
  | 'finance_account'
  | 'finance_transaction'
  | 'finance_recurring'
  | 'goal'
  | 'bucket_item'
  | 'place'
  | 'place_visit'
  | 'media_asset';

export interface BaseRecord {
  id: string;
  userId?: string;
  date: string; // YYYY-MM-DD
  year: number;
  createdAt: string; // ISO UTC
  updatedAt: string; // ISO UTC
  deletedAt: string | null;
  syncStatus: SyncStatus;
  timelineVisible?: boolean;
}

/* -------------------- Media Storage -------------------- */
export type MediaKind = 'photo' | 'video';

export interface MediaAssetRecord extends BaseRecord {
  kind: MediaKind;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  capturedAt: string;
  parentModule: ModuleName;
  parentId: string;
  role?: string; // e.g., 'front' | 'back' | 'side' | 'diary' | 'attachment'
  hasThumbnail: boolean;
}

export interface MediaBlobRecord {
  id: string; // matches MediaAssetRecord.id
  originalBlob: Blob;
  thumbnailBlob: Blob | null;
  mimeType?: string;
  fallbackBytes?: ArrayBuffer;
  updatedAt: string;
}

/* -------------------- Daily Life & Moments -------------------- */
export type CheckInPeriod = 'morning' | 'evening';

export interface CheckInRecord extends BaseRecord {
  period: CheckInPeriod;
  mood: number; // 1-5
  energy: number; // 1-5
  // Morning fields
  priorityTaskIds?: string[];
  commitments?: string;
  intention?: string;
  // Evening fields
  wentWell?: string;
  accomplishments?: string;
  challenges?: string;
  learned?: string;
  gratitude?: string;
  journal?: string;
  notes?: string;
}

export interface ActivityRecord extends BaseRecord {
  title: string;
  category: string;
  startTime?: string; // HH:MM
  endTime?: string; // HH:MM
  durationMinutes?: number;
  description?: string;
  location?: string;
  people?: string[];
  tags?: string[];
  goalId?: string;
  mediaIds?: string[];
}

export interface ActiveTimerState {
  id: string; // 'active_activity_timer'
  title: string;
  category: string;
  startedAtMs: number;
  accumulatedMs: number;
  isRunning: boolean;
  date: string;
}

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface TaskSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskRecord extends BaseRecord {
  title: string;
  description?: string;
  priority: TaskPriority;
  dueDate?: string; // YYYY-MM-DD
  completed: boolean;
  completedAt?: string | null;
  subtasks: TaskSubtask[];
  recurrence: TaskRecurrence;
  tags: string[];
  project?: string;
  reminderTime?: string; // HH:MM
}

export interface HabitRecord extends BaseRecord {
  name: string;
  description?: string;
  scheduleDays: number[]; // 0 (Sun) - 6 (Sat), empty or all 7 = daily
  archived: boolean;
}

export interface HabitCompletionRecord extends BaseRecord {
  habitId: string;
  completed: boolean;
}

export interface MemoryRecord extends BaseRecord {
  title?: string;
  caption?: string;
  time?: string; // HH:MM
  location?: string;
  people: string[];
  tags: string[];
  favourite: boolean;
  isDiaryClip: boolean;
  mediaIds: string[];
}

/* -------------------- Fitness -------------------- */
export type WorkoutType =
  | 'running'
  | 'walking'
  | 'gym'
  | 'cycling'
  | 'swimming'
  | 'sports'
  | 'custom';

export interface GymExerciseEntry {
  id: string;
  exercise: string;
  sets: number;
  reps: number;
  weightKg: number;
  restSeconds?: number;
  notes?: string;
}

export interface WorkoutRecord extends BaseRecord {
  type: WorkoutType;
  customLabel?: string;
  durationMinutes: number;
  distanceKm?: number;
  paceMinPerKm?: number;
  speedKmH?: number;
  calories?: number;
  location?: string;
  notes?: string;
  exercises?: GymExerciseEntry[];
  customMetrics?: Record<string, string>;
}

export interface BodyMeasurement {
  label: string;
  value: number;
  unit: string;
}

export interface BodyProgressRecord extends BaseRecord {
  isBaseline: boolean;
  weightKg?: number;
  bodyFatPercent?: number;
  chestCm?: number;
  waistCm?: number;
  hipsCm?: number;
  armsCm?: number;
  thighsCm?: number;
  customMeasurements: BodyMeasurement[];
  frontMediaId?: string;
  backMediaId?: string;
  sideMediaId?: string;
  notes?: string;
}

export interface SleepRecord extends BaseRecord {
  bedtime: string; // HH:MM
  wakeTime: string; // HH:MM
  durationMinutes: number;
  quality: number; // 1-5
  notes?: string;
}

export type FitnessTargetMetric =
  | 'daily_steps'
  | 'weekly_run_km'
  | 'weekly_workouts'
  | 'weekly_active_minutes'
  | 'target_weight_kg'
  | 'custom';

export interface FitnessTargetRecord extends BaseRecord {
  title: string;
  metric: FitnessTargetMetric;
  targetValue: number;
  unit: string;
  currentManualValue?: number;
}

/* -------------------- Finance -------------------- */
export type AccountType = 'checking' | 'savings' | 'cash' | 'card' | 'other';

export interface FinanceAccountRecord extends BaseRecord {
  name: string;
  type: AccountType;
  openingBalance: number;
  isPrimary: boolean;
  currency: string;
}

export type TransactionType = 'income' | 'expense' | 'savings' | 'transfer';

export interface FinanceTransactionRecord extends BaseRecord {
  type: TransactionType;
  amount: number;
  category: string;
  subcategory?: string;
  accountId: string;
  toAccountId?: string; // for transfers
  paymentMethod?: string;
  merchantOrSource?: string;
  description: string;
  notes?: string;
}

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom_days';

export interface RecurringRuleRecord extends BaseRecord {
  title: string;
  type: Exclude<TransactionType, 'transfer'>;
  amount: number;
  category: string;
  accountId: string;
  frequency: RecurringFrequency;
  customIntervalDays?: number;
  nextDueDate: string; // YYYY-MM-DD
  active: boolean;
  lastPromptedDate?: string;
}

/* -------------------- Goals, Bucket List & Places -------------------- */
export type GoalStatus = 'not_started' | 'in_progress' | 'completed' | 'not_completed';

export interface GoalRecord extends BaseRecord {
  title: string;
  description?: string;
  deadline?: string; // YYYY-MM-DD
  status: GoalStatus;
  notes?: string;
  completedDate?: string;
}

export type BucketStatus = 'pending' | 'completed';

export interface BucketListItemRecord extends BaseRecord {
  slotNumber: number; // 1-100+
  title: string;
  description?: string;
  notes?: string;
  status: BucketStatus;
  completedDate?: string;
  location?: string;
  mediaIds: string[];
}

export interface PlaceRecord extends BaseRecord {
  country: string;
  region?: string;
  city: string;
  placeName: string;
}

export interface PlaceVisitRecord extends BaseRecord {
  placeId: string;
  experience: string;
  notes?: string;
  mediaIds: string[];
}

/* -------------------- System & Sync -------------------- */
export type SyncOperation = 'upsert' | 'delete';

export interface SyncQueueItem {
  id: string;
  userId?: string;
  table: string;
  recordId: string;
  operation: SyncOperation;
  updatedAt: string;
  attempts: number;
  lastError?: string;
}

export interface AppSettingRecord {
  key: string;
  value: unknown;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  category: 'task' | 'recurring' | 'fitness' | 'goal' | 'system';
  read: boolean;
  createdAt: string;
  actionPath?: string;
}
