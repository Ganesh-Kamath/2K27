import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/database';
import { createRecord, listActiveRecords } from '@/db/repository';
import {
  advanceRecurringDate,
  computeAccountBalance,
  computeFinancialSummary,
} from '@/modules/finance/financeUtils';
import type {
  BucketListItemRecord,
  FinanceAccountRecord,
  FinanceTransactionRecord,
  GoalRecord,
  PlaceRecord,
  PlaceVisitRecord,
} from '@/types/records';

describe('Phase 5: Finance, Goals, Bucket List & Places', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it('computes account balances and excludes transfers from income/expense summaries', async () => {
    const checking = await createRecord<FinanceAccountRecord>('financeAccounts', {
      date: '2027-01-01',
      name: 'Checking',
      type: 'checking',
      openingBalance: 1000,
      isPrimary: true,
      currency: 'INR',
    });
    const savingsAcc = await createRecord<FinanceAccountRecord>('financeAccounts', {
      date: '2027-01-01',
      name: 'Vault',
      type: 'savings',
      openingBalance: 500,
      isPrimary: false,
      currency: 'INR',
    });

    const t1 = await createRecord<FinanceTransactionRecord>('financeTransactions', {
      date: '2027-01-01',
      type: 'income',
      amount: 2000,
      category: 'Salary',
      accountId: checking.id,
      description: 'January salary',
    });
    const t2 = await createRecord<FinanceTransactionRecord>('financeTransactions', {
      date: '2027-01-02',
      type: 'expense',
      amount: 300,
      category: 'Groceries',
      accountId: checking.id,
      description: 'Groceries',
    });
    const t3 = await createRecord<FinanceTransactionRecord>('financeTransactions', {
      date: '2027-01-03',
      type: 'transfer',
      amount: 400,
      category: 'Transfer',
      accountId: checking.id,
      toAccountId: savingsAcc.id,
      description: 'Move to vault',
    });

    const txs = [t1, t2, t3];
    expect(computeAccountBalance(checking, txs)).toBe(2300);
    expect(computeAccountBalance(savingsAcc, txs)).toBe(900);

    const summary = computeFinancialSummary(txs);
    expect(summary.income).toBe(2000);
    expect(summary.expenses).toBe(300);
    expect(summary.net).toBe(1700);
  });

  it('advances recurring dates and persists goals, bucket items, and multi-visit places', async () => {
    expect(advanceRecurringDate('2027-01-15', 'monthly')).toBe('2027-02-15');
    expect(advanceRecurringDate('2027-01-01', 'weekly')).toBe('2027-01-08');

    await createRecord<GoalRecord>('goals', {
      date: '2027-01-01',
      title: 'Run a half marathon',
      status: 'in_progress',
    });
    await createRecord<BucketListItemRecord>('bucketItems', {
      date: '2027-01-01',
      slotNumber: 1,
      title: 'Visit Kyoto',
      status: 'pending',
      mediaIds: [],
    });
    const place = await createRecord<PlaceRecord>('places', {
      date: '2027-01-01',
      country: 'India',
      city: 'Bengaluru',
      placeName: 'Lalbagh',
    });
    await createRecord<PlaceVisitRecord>('placeVisits', {
      date: '2027-01-01',
      placeId: place.id,
      experience: 'Morning walk',
      mediaIds: [],
    });
    await createRecord<PlaceVisitRecord>('placeVisits', {
      date: '2027-02-14',
      placeId: place.id,
      experience: 'Flower show',
      mediaIds: [],
    });

    expect(await listActiveRecords<GoalRecord>('goals')).toHaveLength(1);
    expect(await listActiveRecords<BucketListItemRecord>('bucketItems')).toHaveLength(1);
    expect(await listActiveRecords<PlaceVisitRecord>('placeVisits')).toHaveLength(2);
  });
});
