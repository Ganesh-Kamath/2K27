import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { db } from '@/db/database';
import { createRecord } from '@/db/repository';
import { DailySummaryTab } from '@/modules/daily-life/DailySummaryTab';
import { TimelinePage } from '@/modules/timeline/TimelinePage';
import { advanceRecurringDate } from '@/modules/finance/financeUtils';
import type {
  CheckInRecord,
  FinanceTransactionRecord,
  SleepRecord,
  WorkoutRecord,
} from '@/types/records';
import { addMonthsToIsoDate } from '@/utils/date';

describe('Phase 2: Core Feature Completions & Regression Tests', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it('clamps monthly date advancement on month-end and leap years', () => {
    expect(addMonthsToIsoDate('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonthsToIsoDate('2028-01-31', 1)).toBe('2028-02-29');
    expect(advanceRecurringDate('2027-01-31', 'monthly')).toBe('2027-02-28');
    expect(advanceRecurringDate('2028-02-29', 'yearly')).toBe('2029-02-28');
  });

  it('includes workouts and sleep records in DailySummaryTab', async () => {
    await createRecord<WorkoutRecord>('workouts', {
      date: '2027-03-10',
      type: 'running',
      durationMinutes: 40,
      distanceKm: 6,
    });
    await createRecord<SleepRecord>('sleepRecords', {
      date: '2027-03-10',
      bedtime: '23:00',
      wakeTime: '06:30',
      durationMinutes: 450,
      quality: 4,
    });

    render(<DailySummaryTab date="2027-03-10" />);

    expect(await screen.findByText(/1 workouts \(40m\)/i)).toBeInTheDocument();
    expect(screen.getByText(/7h 30m sleep/i)).toBeInTheDocument();
  });

  it('renders module deep-links on TimelinePage day view', async () => {
    await createRecord<CheckInRecord>('checkIns', {
      date: '2027-04-02',
      period: 'morning',
      mood: 4,
      energy: 4,
      intention: 'Focus',
    });
    await createRecord<FinanceTransactionRecord>('financeTransactions', {
      date: '2027-04-02',
      type: 'expense',
      amount: 250,
      category: 'Food & Dining',
      accountId: 'acc-1',
      description: 'Lunch',
    });

    render(
      <MemoryRouter initialEntries={['/timeline?view=day&date=2027-04-02']}>
        <TimelinePage />
      </MemoryRouter>
    );

    expect(await screen.findByRole('link', { name: /Open Check-ins/i })).toHaveAttribute(
      'href',
      '/daily-life?tab=check-ins&date=2027-04-02'
    );
    expect(screen.getByRole('link', { name: /Finance/i })).toHaveAttribute(
      'href',
      '/finance?tab=transactions'
    );
  });
});
