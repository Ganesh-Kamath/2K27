import { db } from '@/db/database';
import { listActiveRecords } from '@/db/repository';
import type {
  GoalRecord,
  NotificationRecord,
  RecurringRuleRecord,
  TaskRecord,
} from '@/types/records';
import { nowIsoUtc, todayIsoDate } from '@/utils/date';

export async function refreshInAppNotifications(): Promise<NotificationRecord[]> {
  const today = todayIsoDate();
  const [tasks, recurring, goals, existing] = await Promise.all([
    listActiveRecords<TaskRecord>('tasks'),
    listActiveRecords<RecurringRuleRecord>('recurringRules'),
    listActiveRecords<GoalRecord>('goals'),
    db.notifications.toArray(),
  ]);

  const existingIds = new Set(existing.map((n) => n.id));
  const toAdd: NotificationRecord[] = [];

  for (const t of tasks) {
    if (!t.completed && t.dueDate && t.dueDate <= today) {
      const id = `task-due-${t.id}-${t.dueDate}`;
      if (!existingIds.has(id)) {
        toAdd.push({
          id,
          title: t.dueDate < today ? 'Overdue Task' : 'Task Due Today',
          body: t.title,
          category: 'task',
          read: false,
          createdAt: nowIsoUtc(),
          actionPath: '/daily-life?tab=tasks',
        });
      }
    }
  }

  for (const r of recurring) {
    if (r.active && r.nextDueDate <= today) {
      const id = `recurring-due-${r.id}-${r.nextDueDate}`;
      if (!existingIds.has(id)) {
        toAdd.push({
          id,
          title: 'Recurring Transaction Due',
          body: `${r.title} (${r.amount})`,
          category: 'recurring',
          read: false,
          createdAt: nowIsoUtc(),
          actionPath: '/finance?tab=recurring',
        });
      }
    }
  }

  for (const g of goals) {
    if (
      g.deadline &&
      g.deadline < today &&
      g.status !== 'completed' &&
      g.status !== 'not_completed'
    ) {
      const id = `goal-overdue-${g.id}`;
      if (!existingIds.has(id)) {
        toAdd.push({
          id,
          title: 'Goal Deadline Passed',
          body: g.title,
          category: 'goal',
          read: false,
          createdAt: nowIsoUtc(),
          actionPath: '/goals',
        });
      }
    }
  }

  if (toAdd.length > 0) {
    await db.notifications.bulkPut(toAdd);
  }

  const all = await db.notifications.toArray();
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function markNotificationRead(id: string): Promise<void> {
  await db.notifications.update(id, { read: true });
}

export async function markAllNotificationsRead(): Promise<void> {
  await db.notifications.toCollection().modify({ read: true });
}
