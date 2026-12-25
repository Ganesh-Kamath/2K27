import { addDaysToIsoDate, getAllDatesInYear } from '@/utils/date';
import type {
  ActivityRecord,
  BodyProgressRecord,
  CheckInRecord,
  FinanceTransactionRecord,
  HabitCompletionRecord,
  MemoryRecord,
  PlaceVisitRecord,
  SleepRecord,
  TaskRecord,
  WorkoutRecord,
} from '@/types/records';

export interface DailyCounts {
  checkIns: number;
  moments: number;
  fitness: number;
  activities: number;
  tasksAndHabits: number;
  financeAndPlaces: number;
}

export interface DayActivityScore {
  date: string;
  rawScore: number;
  level: 0 | 1 | 2 | 3 | 4;
  totalEntries: number;
}

export interface AllModuleRecords {
  checkIns: CheckInRecord[];
  memories: MemoryRecord[];
  workouts: WorkoutRecord[];
  sleepRecords: SleepRecord[];
  bodyProgress: BodyProgressRecord[];
  activities: ActivityRecord[];
  tasks: TaskRecord[];
  habitCompletions: HabitCompletionRecord[];
  financeTransactions: FinanceTransactionRecord[];
  placeVisits: PlaceVisitRecord[];
}

/**
 * Computes a capped weighted documentation score per day so creating many tiny
 * entries in a single module cannot artificially max out the heatmap.
 */
export function scoreToLevel(score: number): 0 | 1 | 2 | 3 | 4 {
  if (score <= 0) return 0;
  if (score <= 2.5) return 1;
  if (score <= 5.5) return 2;
  if (score <= 9.0) return 3;
  return 4;
}

export function computeYearHeatmap(year: number, data: AllModuleRecords): {
  days: DayActivityScore[];
  activeDays: number;
  longestStreak: number;
} {
  const countsByDate = new Map<string, DailyCounts>();

  const ensure = (date: string): DailyCounts => {
    let entry = countsByDate.get(date);
    if (!entry) {
      entry = {
        checkIns: 0,
        moments: 0,
        fitness: 0,
        activities: 0,
        tasksAndHabits: 0,
        financeAndPlaces: 0,
      };
      countsByDate.set(date, entry);
    }
    return entry;
  };

  for (const r of data.checkIns) if (r.year === year) ensure(r.date).checkIns += 1;
  for (const r of data.memories) if (r.year === year) ensure(r.date).moments += 1;
  for (const r of data.workouts) if (r.year === year) ensure(r.date).fitness += 1;
  for (const r of data.sleepRecords) if (r.year === year) ensure(r.date).fitness += 1;
  for (const r of data.bodyProgress) if (r.year === year) ensure(r.date).fitness += 1;
  for (const r of data.activities) if (r.year === year) ensure(r.date).activities += 1;
  for (const r of data.tasks) {
    if (r.completed && r.year === year) ensure(r.date).tasksAndHabits += 1;
  }
  for (const r of data.habitCompletions) {
    if (r.completed && r.year === year) ensure(r.date).tasksAndHabits += 1;
  }
  for (const r of data.financeTransactions) if (r.year === year) ensure(r.date).financeAndPlaces += 1;
  for (const r of data.placeVisits) if (r.year === year) ensure(r.date).financeAndPlaces += 1;

  const yearDates = getAllDatesInYear(year);
  let activeDays = 0;
  let currentStreak = 0;
  let longestStreak = 0;

  const days: DayActivityScore[] = yearDates.map((date) => {
    const c = countsByDate.get(date);
    if (!c) {
      currentStreak = 0;
      return { date, rawScore: 0, level: 0, totalEntries: 0 };
    }

    const rawScore =
      Math.min(c.checkIns, 2) * 2.0 +
      Math.min(c.moments, 2) * 2.0 +
      Math.min(c.fitness, 2) * 2.0 +
      Math.min(c.activities, 3) * 1.0 +
      Math.min(c.tasksAndHabits, 4) * 0.5 +
      Math.min(c.financeAndPlaces, 2) * 0.5;

    const totalEntries =
      c.checkIns + c.moments + c.fitness + c.activities + c.tasksAndHabits + c.financeAndPlaces;

    const level = scoreToLevel(rawScore);
    if (level > 0) {
      activeDays += 1;
      currentStreak += 1;
      if (currentStreak > longestStreak) longestStreak = currentStreak;
    } else {
      currentStreak = 0;
    }

    return { date, rawScore: Number(rawScore.toFixed(1)), level, totalEntries };
  });

  return { days, activeDays, longestStreak };
}

export function computeGlobalLongestStreak(activeDatesSet: Set<string>): number {
  const sorted = Array.from(activeDatesSet).sort();
  let best = 0;
  let current = 0;
  let prev: string | null = null;

  for (const d of sorted) {
    if (prev && addDaysToIsoDate(prev, 1) === d) {
      current += 1;
    } else {
      current = 1;
    }
    if (current > best) best = current;
    prev = d;
  }
  return best;
}
