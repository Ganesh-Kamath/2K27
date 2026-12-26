import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  DateInput,
  Dialog,
  EmptyState,
  Input,
  Select,
  Textarea,
  TimeInput,
} from '@/components/ui';
import { createRecord, listActiveRecords, softDeleteRecord, updateRecord } from '@/db/repository';
import type { TaskPriority, TaskRecord, TaskRecurrence, TaskSubtask } from '@/types/records';
import {
  addDaysToIsoDate,
  addMonthsToIsoDate,
  formatDisplayDate,
  generateId,
  nowIsoUtc,
  todayIsoDate,
} from '@/utils/date';
import { useToast } from '@/app/providers/ToastProvider';

type TaskView = 'today' | 'upcoming' | 'overdue' | 'completed';

function nextRecurringDate(currentDue: string, recurrence: TaskRecurrence): string {
  if (recurrence === 'daily') return addDaysToIsoDate(currentDue, 1);
  if (recurrence === 'weekly') return addDaysToIsoDate(currentDue, 7);
  if (recurrence === 'monthly') return addMonthsToIsoDate(currentDue, 1);
  return currentDue;
}

export function TasksTab({ date }: { date: string }) {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [view, setView] = useState<TaskView>('today');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<TaskRecord | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(date);
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [project, setProject] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [reminderTime, setReminderTime] = useState('');
  const [subtasksText, setSubtasksText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<TaskRecord | null>(null);

  const loadTasks = useCallback(async () => {
    const rows = await listActiveRecords<TaskRecord>('tasks');
    rows.sort((a, b) => (a.dueDate ?? a.date).localeCompare(b.dueDate ?? b.date));
    setTasks(rows);
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const today = todayIsoDate();

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      const effectiveDue = t.dueDate ?? t.date;
      if (view === 'completed') return t.completed;
      if (t.completed) return false;
      if (view === 'overdue') return effectiveDue < today;
      if (view === 'today') return effectiveDue === date || effectiveDue === today;
      if (view === 'upcoming') return effectiveDue > today;
      return true;
    });
  }, [tasks, view, today, date]);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setPriority('medium');
    setDueDate(date);
    setRecurrence('none');
    setProject('');
    setTagsText('');
    setReminderTime('');
    setSubtasksText('');
    setEditorOpen(true);
  };

  const openEdit = (task: TaskRecord) => {
    setEditing(task);
    setTitle(task.title);
    setDescription(task.description ?? '');
    setPriority(task.priority);
    setDueDate(task.dueDate ?? task.date);
    setRecurrence(task.recurrence);
    setProject(task.project ?? '');
    setTagsText(task.tags.join(', '));
    setReminderTime(task.reminderTime ?? '');
    setSubtasksText(task.subtasks.map((s) => s.title).join('\n'));
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const subtasks: TaskSubtask[] = subtasksText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => ({
        id: editing?.subtasks[idx]?.id ?? generateId(),
        title: line,
        completed: editing?.subtasks[idx]?.completed ?? false,
      }));

    const payload = {
      date: dueDate || date,
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      dueDate: dueDate || undefined,
      recurrence,
      project: project.trim() || undefined,
      tags: tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      reminderTime: reminderTime || undefined,
      subtasks,
    };

    if (editing) {
      await updateRecord<TaskRecord>('tasks', editing.id, payload);
      showToast({ title: 'Task updated', tone: 'success' });
    } else {
      await createRecord<TaskRecord>('tasks', {
        ...payload,
        completed: false,
        completedAt: null,
      });
      showToast({ title: 'Task created', tone: 'success' });
    }
    setEditorOpen(false);
    await loadTasks();
  };

  const toggleTask = async (task: TaskRecord) => {
    const nextCompleted = !task.completed;
    await updateRecord<TaskRecord>('tasks', task.id, {
      completed: nextCompleted,
      completedAt: nextCompleted ? nowIsoUtc() : null,
    });

    if (nextCompleted && task.recurrence !== 'none') {
      const nextDue = nextRecurringDate(task.dueDate ?? task.date, task.recurrence);
      await createRecord<TaskRecord>('tasks', {
        date: nextDue,
        title: task.title,
        description: task.description,
        priority: task.priority,
        dueDate: nextDue,
        completed: false,
        completedAt: null,
        subtasks: task.subtasks.map((s) => ({ ...s, id: generateId(), completed: false })),
        recurrence: task.recurrence,
        tags: task.tags,
        project: task.project,
        reminderTime: task.reminderTime,
      });
    }
    await loadTasks();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await softDeleteRecord('tasks', deleteTarget.id);
    setDeleteTarget(null);
    showToast({ title: 'Task moved to Recycle Bin', tone: 'info' });
    await loadTasks();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'completed', label: 'Completed' },
            ] as const
          ).map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={view === item.id ? 'primary' : 'secondary'}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <Button variant="primary" size="sm" onClick={openNew}>
          <Plus size={14} />
          New Task
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={`No ${view} tasks`}
          description="Tasks created here can also be linked directly in your Morning Check-in."
          actionLabel="Add Task"
          onAction={openNew}
        />
      ) : (
        <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
          {filtered.map((task) => (
            <Card key={task.id} style={{ padding: 'var(--space-3) var(--space-4)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => void toggleTask(task)}
                    aria-label={task.completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: 2,
                      cursor: 'pointer',
                      color: task.completed ? 'var(--accent-sage)' : 'var(--text-muted)',
                    }}
                  >
                    {task.completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                  </button>
                  <div>
                    <div
                      style={{
                        fontWeight: 500,
                        textDecoration: task.completed ? 'line-through' : 'none',
                        color: task.completed ? 'var(--text-muted)' : 'var(--text-primary)',
                      }}
                    >
                      {task.title}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 2 }}>
                      Priority: {task.priority}
                      {task.dueDate ? ` · Due ${formatDisplayDate(task.dueDate)}` : ''}
                      {task.recurrence !== 'none' ? ` · Repeats ${task.recurrence}` : ''}
                      {task.project ? ` · ${task.project}` : ''}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(task)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label="Delete task"
                    onClick={() => setDeleteTarget(task)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={editorOpen} onClose={() => setEditorOpen(false)} title={editing ? 'Edit Task' : 'New Task'}>
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <Textarea
            label="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ minHeight: 68 }}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
              ]}
            />
            <DateInput label="Due Date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Select
              label="Recurrence"
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
              options={[
                { value: 'none', label: 'None' },
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'monthly', label: 'Monthly' },
              ]}
            />
            <TimeInput label="Reminder (optional)" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Input label="Project / Group" value={project} onChange={(e) => setProject(e.target.value)} />
            <Input label="Tags (comma-separated)" value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
          </div>
          <Textarea
            label="Subtasks (one per line)"
            value={subtasksText}
            onChange={(e) => setSubtasksText(e.target.value)}
            style={{ minHeight: 72 }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Task
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Task?"
        message="This task will be moved to the 30-day Recycle Bin."
        confirmLabel="Move to Recycle Bin"
        destructive
      />
    </div>
  );
}
