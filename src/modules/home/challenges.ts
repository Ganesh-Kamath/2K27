import type { AllModuleRecords } from './heatmapUtils';
import { getMonthKey, todayIsoDate } from '@/utils/date';

export type BadgeRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';
export type ChallengeStatus = 'Completed' | 'In Progress' | 'Not Completed';

export interface MonthlyChallengeEvaluation {
  id: string;
  title: string;
  description: string;
  rarity: BadgeRarity;
  progress: number;
  target: number;
  status: ChallengeStatus;
  completedDate?: string;
}

export function evaluateMonthlyChallenges(
  monthKey: string,
  data: AllModuleRecords
): MonthlyChallengeEvaluation[] {
  const currentMonth = getMonthKey(todayIsoDate());
  const isPastMonth = monthKey < currentMonth;

  const monthCheckInDays = new Set(
    data.checkIns.filter((c) => getMonthKey(c.date) === monthKey).map((c) => c.date)
  );
  const monthMoments = data.memories.filter((m) => getMonthKey(m.date) === monthKey);
  const monthWorkouts = data.workouts.filter((w) => getMonthKey(w.date) === monthKey);
  const monthFinance = data.financeTransactions.filter((t) => getMonthKey(t.date) === monthKey);

  const build = (
    id: string,
    title: string,
    description: string,
    rarity: BadgeRarity,
    dates: string[],
    target: number
  ): MonthlyChallengeEvaluation => {
    const sorted = [...dates].sort();
    const progress = sorted.length;
    if (progress >= target) {
      return {
        id,
        title,
        description,
        rarity,
        progress: target,
        target,
        status: 'Completed',
        completedDate: sorted[target - 1],
      };
    }
    return {
      id,
      title,
      description,
      rarity,
      progress,
      target,
      status: isPastMonth ? 'Not Completed' : 'In Progress',
    };
  };

  return [
    build(
      'check-in-anchor',
      'Daily Anchor',
      'Record check-ins on 10 distinct days this month.',
      'Common',
      Array.from(monthCheckInDays),
      10
    ),
    build(
      'moment-keeper',
      'Moment Keeper',
      'Capture 8 memories or daily diary clips this month.',
      'Rare',
      monthMoments.map((m) => m.date),
      8
    ),
    build(
      'movement-rhythm',
      'Movement Rhythm',
      'Log 12 workouts this month.',
      'Epic',
      monthWorkouts.map((w) => w.date),
      12
    ),
    build(
      'ledger-clarity',
      'Ledger Clarity',
      'Record 15 financial entries this month.',
      'Legendary',
      monthFinance.map((t) => t.date),
      15
    ),
  ];
}
