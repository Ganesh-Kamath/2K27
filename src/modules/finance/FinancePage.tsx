import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  DateInput,
  Dialog,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '@/components/ui';
import { createRecord, listActiveRecords, softDeleteRecord, updateRecord } from '@/db/repository';
import type {
  AccountType,
  FinanceAccountRecord,
  FinanceTransactionRecord,
  RecurringFrequency,
  RecurringRuleRecord,
  TransactionType,
} from '@/types/records';
import { formatDisplayDate, getMonthKey, todayIsoDate } from '@/utils/date';
import {
  advanceRecurringDate,
  computeAccountBalance,
  computeCategoryBreakdown,
  computeFinancialSummary,
  formatCurrency,
} from './financeUtils';
import { useToast } from '@/app/providers/ToastProvider';

type FinanceTab = 'overview' | 'transactions' | 'accounts' | 'recurring';

const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Housing & Utilities',
  'Health',
  'Education',
  'Shopping',
  'Entertainment',
  'Travel',
  'Other',
];

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Allowance', 'Gift', 'Refund', 'Other'];

export function FinancePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const rawTab = searchParams.get('tab');
  const activeTab: FinanceTab =
    rawTab === 'transactions' || rawTab === 'accounts' || rawTab === 'recurring'
      ? rawTab
      : 'overview';

  const [accounts, setAccounts] = useState<FinanceAccountRecord[]>([]);
  const [transactions, setTransactions] = useState<FinanceTransactionRecord[]>([]);
  const [recurringRules, setRecurringRules] = useState<RecurringRuleRecord[]>([]);

  // Transaction editor
  const [txOpen, setTxOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<FinanceTransactionRecord | null>(null);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Food & Dining');
  const [txCustomCategory, setTxCustomCategory] = useState('');
  const [txSubcategory, setTxSubcategory] = useState('');
  const [txDate, setTxDate] = useState(todayIsoDate());
  const [txAccountId, setTxAccountId] = useState('');
  const [txToAccountId, setTxToAccountId] = useState('');
  const [txPaymentMethod, setTxPaymentMethod] = useState('');
  const [txMerchant, setTxMerchant] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [txNotes, setTxNotes] = useState('');
  const [deleteTxTarget, setDeleteTxTarget] = useState<FinanceTransactionRecord | null>(null);

  // Account editor
  const [accOpen, setAccOpen] = useState(false);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('checking');
  const [accOpening, setAccOpening] = useState('0');
  const [accCurrency, setAccCurrency] = useState('INR');
  const [savingTx, setSavingTx] = useState(false);

  // Recurring editor
  const [recOpen, setRecOpen] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<Exclude<TransactionType, 'transfer'>>('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState('Housing & Utilities');
  const [recAccountId, setRecAccountId] = useState('');
  const [recFreq, setRecFreq] = useState<RecurringFrequency>('monthly');
  const [recCustomDays, setRecCustomDays] = useState('14');
  const [recNextDue, setRecNextDue] = useState(todayIsoDate());

  const loadFinance = useCallback(async () => {
    let accs = await listActiveRecords<FinanceAccountRecord>('financeAccounts');
    if (accs.length === 0) {
      const primary = await createRecord<FinanceAccountRecord>('financeAccounts', {
        date: todayIsoDate(),
        name: 'Primary Account',
        type: 'checking',
        openingBalance: 0,
        isPrimary: true,
        currency: 'INR',
      });
      accs = [primary];
    }

    const [txs, recs] = await Promise.all([
      listActiveRecords<FinanceTransactionRecord>('financeTransactions'),
      listActiveRecords<RecurringRuleRecord>('recurringRules'),
    ]);
    txs.sort((a, b) => b.date.localeCompare(a.date));

    setAccounts(accs);
    setTransactions(txs);
    setRecurringRules(recs);
    setTxAccountId((prev) => prev || accs[0]?.id || '');
    setRecAccountId((prev) => prev || accs[0]?.id || '');
  }, []);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  const currentMonthKey = getMonthKey(todayIsoDate());
  const monthTransactions = useMemo(
    () => transactions.filter((t) => getMonthKey(t.date) === currentMonthKey),
    [transactions, currentMonthKey]
  );

  const monthSummary = useMemo(() => computeFinancialSummary(monthTransactions), [monthTransactions]);
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(monthTransactions, 'expense'),
    [monthTransactions]
  );

  const today = todayIsoDate();
  const dueRecurring = useMemo(
    () => recurringRules.filter((r) => r.active && r.nextDueDate <= today),
    [recurringRules, today]
  );

  const openNewTx = () => {
    setEditingTx(null);
    setTxType('expense');
    setTxAmount('');
    setTxCategory('Food & Dining');
    setTxCustomCategory('');
    setTxSubcategory('');
    setTxDate(todayIsoDate());
    setTxAccountId(accounts[0]?.id ?? '');
    setTxToAccountId(accounts[1]?.id ?? accounts[0]?.id ?? '');
    setTxPaymentMethod('');
    setTxMerchant('');
    setTxDescription('');
    setTxNotes('');
    setTxOpen(true);
  };

  const openEditTx = (tx: FinanceTransactionRecord) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxAmount(String(tx.amount));
    setTxCategory(tx.category);
    setTxCustomCategory('');
    setTxSubcategory(tx.subcategory ?? '');
    setTxDate(tx.date);
    setTxAccountId(tx.accountId);
    setTxToAccountId(tx.toAccountId ?? '');
    setTxPaymentMethod(tx.paymentMethod ?? '');
    setTxMerchant(tx.merchantOrSource ?? '');
    setTxDescription(tx.description);
    setTxNotes(tx.notes ?? '');
    setTxOpen(true);
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingTx) return;
    const amount = Number.parseFloat(txAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !txAccountId) return;

    if (txType === 'transfer' && txAccountId === txToAccountId) {
      showToast({
        title: 'Invalid transfer',
        description: 'Source and destination accounts must be different.',
        tone: 'error',
      });
      return;
    }

    setSavingTx(true);
    try {
      const resolvedCategory =
        txType === 'transfer'
          ? 'Transfer'
          : txCategory === 'Other' && txCustomCategory.trim()
            ? txCustomCategory.trim()
            : txCategory;

      const payload = {
        date: txDate,
        type: txType,
        amount: Number(amount.toFixed(2)),
        category: resolvedCategory,
        subcategory: txSubcategory.trim() || undefined,
        accountId: txAccountId,
        toAccountId: txType === 'transfer' ? txToAccountId : undefined,
        paymentMethod: txPaymentMethod.trim() || undefined,
        merchantOrSource: txMerchant.trim() || undefined,
        description: txDescription.trim() || resolvedCategory,
        notes: txNotes.trim() || undefined,
      };

      if (editingTx) {
        await updateRecord<FinanceTransactionRecord>('financeTransactions', editingTx.id, payload);
        showToast({ title: 'Transaction updated', tone: 'success' });
      } else {
        await createRecord<FinanceTransactionRecord>('financeTransactions', payload);
        showToast({ title: 'Transaction recorded', tone: 'success' });
      }
      setTxOpen(false);
      await loadFinance();
    } finally {
      setSavingTx(false);
    }
  };

  const handleDeleteTx = async () => {
    if (!deleteTxTarget) return;
    await softDeleteRecord('financeTransactions', deleteTxTarget.id);
    setDeleteTxTarget(null);
    showToast({ title: 'Transaction moved to Recycle Bin', tone: 'info' });
    await loadFinance();
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    await createRecord<FinanceAccountRecord>('financeAccounts', {
      date: todayIsoDate(),
      name: accName.trim(),
      type: accType,
      openingBalance: Number.parseFloat(accOpening) || 0,
      isPrimary: false,
      currency: accCurrency || 'INR',
    });
    setAccOpen(false);
    setAccName('');
    setAccOpening('0');
    showToast({ title: 'Account added', tone: 'success' });
    await loadFinance();
  };

  const handleSaveRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number.parseFloat(recAmount);
    if (!recTitle.trim() || !Number.isFinite(amount) || amount <= 0 || !recAccountId) return;
    await createRecord<RecurringRuleRecord>('recurringRules', {
      date: recNextDue,
      title: recTitle.trim(),
      type: recType,
      amount: Number(amount.toFixed(2)),
      category: recCategory,
      accountId: recAccountId,
      frequency: recFreq,
      customIntervalDays: recFreq === 'custom_days' ? Number.parseInt(recCustomDays, 10) || 14 : undefined,
      nextDueDate: recNextDue,
      active: true,
    });
    setRecOpen(false);
    setRecTitle('');
    setRecAmount('');
    showToast({ title: 'Recurring schedule saved', tone: 'success' });
    await loadFinance();
  };

  const handleRecurringAction = async (rule: RecurringRuleRecord, occurred: boolean) => {
    if (occurred) {
      await createRecord<FinanceTransactionRecord>('financeTransactions', {
        date: rule.nextDueDate,
        type: rule.type,
        amount: rule.amount,
        category: rule.category,
        accountId: rule.accountId,
        description: rule.title,
      });
    }
    const nextDate = advanceRecurringDate(
      rule.nextDueDate,
      rule.frequency,
      rule.customIntervalDays
    );
    await updateRecord<RecurringRuleRecord>('recurringRules', rule.id, {
      nextDueDate: nextDate,
      lastPromptedDate: rule.nextDueDate,
    });
    showToast({
      title: occurred ? 'Recurring transaction recorded' : 'Occurrence skipped',
      description: `Next due: ${formatDisplayDate(nextDate)}`,
      tone: occurred ? 'success' : 'info',
    });
    await loadFinance();
  };

  const accountNameById = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'Account';

  return (
    <>
      <PageHeader
        eyebrow="Personal Ledger"
        title="Finance"
        subtitle="Track accounts, income, expenses, savings, and transfers without double-counting."
        actions={
          <Button variant="primary" onClick={openNewTx}>
            <Plus size={15} />
            Add Transaction
          </Button>
        }
      />

      {dueRecurring.length > 0 ? (
        <Card style={{ marginBottom: 'var(--space-5)', borderColor: 'var(--accent-gold-border)' }}>
          <CardHeader
            title="Recurring Transactions Due"
            subtitle="Confirm whether each scheduled transaction occurred."
          />
          <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
            {dueRecurring.map((rule) => (
              <div
                key={rule.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  padding: 'var(--space-3)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{rule.title}</div>
                  <div className="tabular-nums" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                    {formatCurrency(rule.amount)} · Due {formatDisplayDate(rule.nextDueDate)} ({rule.frequency})
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button size="sm" variant="primary" onClick={() => void handleRecurringAction(rule, true)}>
                    Occurred
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void handleRecurringAction(rule, false)}>
                    Skip
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: 'var(--space-5)' }}>
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'transactions', label: 'Transactions' },
            { id: 'accounts', label: 'Accounts' },
            { id: 'recurring', label: 'Recurring' },
          ] as const
        ).map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={activeTab === tab.id ? 'primary' : 'secondary'}
            onClick={() => setSearchParams({ tab: tab.id })}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === 'overview' ? (
        <div style={{ display: 'grid', gap: 'var(--space-5)' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 'var(--space-3)',
            }}
          >
            <Card style={{ padding: 'var(--space-4)' }}>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>This Month Income</div>
              <div className="tabular-nums" style={{ fontSize: 'var(--text-xl)', fontWeight: 600, color: 'var(--accent-sage)' }}>
                {formatCurrency(monthSummary.income)}
              </div>
            </Card>
            <Card style={{ padding: 'var(--space-4)' }}>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>This Month Expenses</div>
              <div className="tabular-nums" style={{ fontSize: 'var(--text-xl)', fontWeight: 600, color: 'var(--status-danger)' }}>
                {formatCurrency(monthSummary.expenses)}
              </div>
            </Card>
            <Card style={{ padding: 'var(--space-4)' }}>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>This Month Savings</div>
              <div className="tabular-nums" style={{ fontSize: 'var(--text-xl)', fontWeight: 600, color: 'var(--accent-gold)' }}>
                {formatCurrency(monthSummary.savings)}
              </div>
            </Card>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: 'var(--space-4)',
            }}
          >
            <Card>
              <CardHeader title="Account Balances" />
              <div className="tabular-nums" style={{ display: 'grid', gap: 10 }}>
                {accounts.map((acc) => (
                  <div key={acc.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{acc.name}</span>
                    <strong>{formatCurrency(computeAccountBalance(acc, transactions), acc.currency)}</strong>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <CardHeader title="Monthly Expense Breakdown" />
              {categoryBreakdown.length === 0 ? (
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>
                  No expenses recorded this month.
                </p>
              ) : (
                <div className="tabular-nums" style={{ display: 'grid', gap: 8 }}>
                  {categoryBreakdown.map((c) => (
                    <div key={c.category} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-sm)' }}>
                      <span>{c.category}</span>
                      <strong>{formatCurrency(c.total)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      ) : null}

      {activeTab === 'transactions' ? (
        transactions.length === 0 ? (
          <EmptyState
            title="No transactions yet"
            description="Record income, expenses, savings, or transfers between accounts."
            actionLabel="Add Transaction"
            onAction={openNewTx}
          />
        ) : (
          <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
            {transactions.map((tx) => (
              <Card key={tx.id} style={{ padding: 'var(--space-3) var(--space-4)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                      {formatDisplayDate(tx.date)} · {tx.category} · {accountNameById(tx.accountId)}
                      {tx.type === 'transfer' && tx.toAccountId
                        ? ` → ${accountNameById(tx.toAccountId)}`
                        : ''}
                    </div>
                    <div style={{ fontWeight: 500 }}>{tx.description}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="tabular-nums"
                      style={{
                        fontWeight: 600,
                        color:
                          tx.type === 'income'
                            ? 'var(--accent-sage)'
                            : tx.type === 'expense'
                              ? 'var(--status-danger)'
                              : 'var(--accent-gold)',
                      }}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : ''}
                      {formatCurrency(tx.amount)}
                    </span>
                    <Button variant="ghost" size="sm" onClick={() => openEditTx(tx)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label="Delete transaction"
                      onClick={() => setDeleteTxTarget(tx)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : null}

      {activeTab === 'accounts' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="primary" size="sm" onClick={() => setAccOpen(true)}>
              <Plus size={14} />
              Add Account
            </Button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 'var(--space-3)' }}>
            {accounts.map((acc) => (
              <Card key={acc.id} style={{ padding: 'var(--space-4)' }}>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  {acc.type} {acc.isPrimary ? '· Primary' : ''}
                </div>
                <div style={{ fontWeight: 600, fontSize: 'var(--text-md)', marginTop: 2 }}>{acc.name}</div>
                <div className="tabular-nums" style={{ fontSize: 'var(--text-xl)', fontWeight: 600, color: 'var(--accent-gold)', marginTop: 8 }}>
                  {formatCurrency(computeAccountBalance(acc, transactions), acc.currency)}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {activeTab === 'recurring' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="primary" size="sm" onClick={() => setRecOpen(true)}>
              <Plus size={14} />
              Add Recurring Rule
            </Button>
          </div>
          {recurringRules.length === 0 ? (
            <EmptyState
              title="No recurring schedules"
              description="Schedule rent, salary, or subscriptions. On the due date, 2K27 asks you to confirm or skip."
              actionLabel="Add Recurring Rule"
              onAction={() => setRecOpen(true)}
            />
          ) : (
            <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
              {recurringRules.map((r) => (
                <Card key={r.id} style={{ padding: 'var(--space-3) var(--space-4)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{r.title}</div>
                      <div className="tabular-nums" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                        {formatCurrency(r.amount)} · {r.frequency} · Next due {formatDisplayDate(r.nextDueDate)}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label="Delete recurring rule"
                      onClick={async () => {
                        await softDeleteRecord('recurringRules', r.id);
                        await loadFinance();
                      }}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <Dialog open={txOpen} onClose={() => setTxOpen(false)} title={editingTx ? 'Edit Transaction' : 'New Transaction'}>
        <form onSubmit={handleSaveTx} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Select
              label="Type"
              value={txType}
              onChange={(e) => {
                const next = e.target.value as TransactionType;
                setTxType(next);
                setTxCategory(next === 'income' ? 'Salary' : next === 'savings' ? 'Savings' : 'Food & Dining');
              }}
              options={[
                { value: 'expense', label: 'Expense' },
                { value: 'income', label: 'Income' },
                { value: 'savings', label: 'Savings' },
                { value: 'transfer', label: 'Transfer' },
              ]}
            />
            <Input
              label="Amount"
              type="number"
              step="0.01"
              min="0.01"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <DateInput label="Date" value={txDate} onChange={(e) => setTxDate(e.target.value)} required />
            <Select
              label={txType === 'transfer' ? 'From Account' : 'Account'}
              value={txAccountId}
              onChange={(e) => setTxAccountId(e.target.value)}
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
          </div>

          {txType === 'transfer' ? (
            <Select
              label="To Account"
              value={txToAccountId}
              onChange={(e) => setTxToAccountId(e.target.value)}
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
              <Select
                label="Category"
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                options={(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => ({
                  value: c,
                  label: c,
                }))}
              />
              <Input
                label="Subcategory (optional)"
                value={txSubcategory}
                onChange={(e) => setTxSubcategory(e.target.value)}
              />
            </div>
          )}

          {txCategory === 'Other' && txType !== 'transfer' ? (
            <Input
              label="Custom Category"
              value={txCustomCategory}
              onChange={(e) => setTxCustomCategory(e.target.value)}
            />
          ) : null}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Input
              label="Merchant / Source"
              value={txMerchant}
              onChange={(e) => setTxMerchant(e.target.value)}
            />
            <Input
              label="Payment Method"
              placeholder="UPI, Card, Cash"
              value={txPaymentMethod}
              onChange={(e) => setTxPaymentMethod(e.target.value)}
            />
          </div>

          <Input
            label="Description"
            value={txDescription}
            onChange={(e) => setTxDescription(e.target.value)}
          />
          <Textarea label="Notes (optional)" value={txNotes} onChange={(e) => setTxNotes(e.target.value)} style={{ minHeight: 60 }} />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setTxOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={savingTx}>Save Transaction</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={accOpen} onClose={() => setAccOpen(false)} title="Add Account">
        <form onSubmit={handleSaveAccount} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <Input label="Account Name" value={accName} onChange={(e) => setAccName(e.target.value)} required />
          <Select
            label="Type"
            value={accType}
            onChange={(e) => setAccType(e.target.value as AccountType)}
            options={[
              { value: 'checking', label: 'Checking / Bank' },
              { value: 'savings', label: 'Savings' },
              { value: 'cash', label: 'Cash' },
              { value: 'card', label: 'Card' },
              { value: 'other', label: 'Other' },
            ]}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Input label="Opening Balance" type="number" step="0.01" value={accOpening} onChange={(e) => setAccOpening(e.target.value)} />
            <Select
              label="Currency"
              value={accCurrency}
              onChange={(e) => setAccCurrency(e.target.value)}
              options={[
                { value: 'INR', label: 'INR (₹)' },
                { value: 'USD', label: 'USD ($)' },
                { value: 'EUR', label: 'EUR (€)' },
                { value: 'GBP', label: 'GBP (£)' },
                { value: 'JPY', label: 'JPY (¥)' },
                { value: 'CAD', label: 'CAD ($)' },
                { value: 'AUD', label: 'AUD ($)' },
              ]}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setAccOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Account</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={recOpen} onClose={() => setRecOpen(false)} title="Add Recurring Rule">
        <form onSubmit={handleSaveRecurring} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <Input label="Title" placeholder="Rent, Salary, Gym" value={recTitle} onChange={(e) => setRecTitle(e.target.value)} required />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Select
              label="Type"
              value={recType}
              onChange={(e) => setRecType(e.target.value as Exclude<TransactionType, 'transfer'>)}
              options={[
                { value: 'expense', label: 'Expense' },
                { value: 'income', label: 'Income' },
                { value: 'savings', label: 'Savings' },
              ]}
            />
            <Input label="Amount" type="number" step="0.01" min="0.01" value={recAmount} onChange={(e) => setRecAmount(e.target.value)} required />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Select
              label="Frequency"
              value={recFreq}
              onChange={(e) => setRecFreq(e.target.value as RecurringFrequency)}
              options={[
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'monthly', label: 'Monthly' },
                { value: 'yearly', label: 'Yearly' },
                { value: 'custom_days', label: 'Custom Days' },
              ]}
            />
            <DateInput label="Next Due Date" value={recNextDue} onChange={(e) => setRecNextDue(e.target.value)} required />
          </div>
          {recFreq === 'custom_days' ? (
            <Input label="Interval (days)" type="number" min={1} value={recCustomDays} onChange={(e) => setRecCustomDays(e.target.value)} />
          ) : null}
          <Select
            label="Account"
            value={recAccountId}
            onChange={(e) => setRecAccountId(e.target.value)}
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
          />
          <Input label="Category" value={recCategory} onChange={(e) => setRecCategory(e.target.value)} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setRecOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Schedule</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTxTarget)}
        onClose={() => setDeleteTxTarget(null)}
        onConfirm={() => void handleDeleteTx()}
        title="Delete Transaction?"
        message="This transaction will be moved to the 30-day Recycle Bin."
        confirmLabel="Move to Recycle Bin"
        destructive
      />
    </>
  );
}
