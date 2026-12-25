import { describe, expect, it } from 'vitest';
import { computeYearHeatmap, type AllModuleRecords } from '@/modules/home/heatmapUtils';
import { evaluateMonthlyChallenges } from '@/modules/home/challenges';

function emptyRecords(): AllModuleRecords {
  return {
    checkIns: [],
    memories: [],
    workouts: [],
    sleepRecords: [],
    bodyProgress: [],
    activities: [],
    tasks: [],
    habitCompletions: [],
    financeTransactions: [],
    placeVisits: [],
  };
}

describe('Phase 6: Heatmap Scoring & Monthly Challenges', () => {
  it('caps per-module contributions so many tiny entries cannot max out the heatmap', () => {
    const data = emptyRecords();
    for (let i = 0; i < 20; i += 1) {
      data.tasks.push({
        id: `t-${i}`,
        date: '2027-01-01',
        year: 2027,
        createdAt: '2027-01-01T00:00:00Z',
        updatedAt: '2027-01-01T00:00:00Z',
        deletedAt: null,
        syncStatus: 'local',
        title: `Task ${i}`,
        priority: 'low',
        completed: true,
        subtasks: [],
        recurrence: 'none',
        tags: [],
      });
    }

    const result = computeYearHeatmap(2027, data);
    const jan1 = result.days.find((d) => d.date === '2027-01-01');
    expect(jan1).toBeDefined();
    expect(jan1?.rawScore).toBe(2); // capped at 4 * 0.5 = 2.0
    expect(jan1?.level).toBe(1);
    expect(result.activeDays).toBe(1);
    expect(result.longestStreak).toBe(1);
  });

  it('evaluates monthly challenges and marks past incomplete challenges as Not Completed', () => {
    const data = emptyRecords();
    const pastResult = evaluateMonthlyChallenges('2025-01', data);
    expect(pastResult.every((c) => c.status === 'Not Completed')).toBe(true);
  });
});
