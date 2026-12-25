import { useCallback, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button, Card, CardHeader, Input, Textarea } from '@/components/ui';
import { createRecord, listActiveRecords, listRecordsByDate, updateRecord } from '@/db/repository';
import type { CheckInRecord, TaskRecord } from '@/types/records';
import { useToast } from '@/app/providers/ToastProvider';

function RatingButtons({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="ui-field">
      <span className="ui-field__label">{label}</span>
      <div style={{ display: 'flex', gap: 6 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Button
            key={n}
            type="button"
            variant={value === n ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => onChange(n)}
            aria-pressed={value === n}
          >
            {n}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function CheckInsTab({ date }: { date: string }) {
  const { showToast } = useToast();
  const [morningRecord, setMorningRecord] = useState<CheckInRecord | null>(null);
  const [eveningRecord, setEveningRecord] = useState<CheckInRecord | null>(null);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);

  // Morning state
  const [mMood, setMMood] = useState(3);
  const [mEnergy, setMEnergy] = useState(3);
  const [priorityTaskIds, setPriorityTaskIds] = useState<string[]>([]);
  const [commitments, setCommitments] = useState('');
  const [intention, setIntention] = useState('');
  const [mNotes, setMNotes] = useState('');
  const [savingMorning, setSavingMorning] = useState(false);

  // Evening state
  const [eMood, setEMood] = useState(3);
  const [eEnergy, setEEnergy] = useState(3);
  const [wentWell, setWentWell] = useState('');
  const [accomplishments, setAccomplishments] = useState('');
  const [challenges, setChallenges] = useState('');
  const [learned, setLearned] = useState('');
  const [gratitude, setGratitude] = useState('');
  const [journal, setJournal] = useState('');
  const [savingEvening, setSavingEvening] = useState(false);

  const loadData = useCallback(async () => {
    const [dayCheckIns, activeTasks] = await Promise.all([
      listRecordsByDate<CheckInRecord>('checkIns', date),
      listActiveRecords<TaskRecord>('tasks'),
    ]);

    const morning = dayCheckIns.find((c) => c.period === 'morning') ?? null;
    const evening = dayCheckIns.find((c) => c.period === 'evening') ?? null;

    setMorningRecord(morning);
    setEveningRecord(evening);
    setTasks(activeTasks.filter((t) => !t.completed));

    setMMood(morning?.mood ?? 3);
    setMEnergy(morning?.energy ?? 3);
    setPriorityTaskIds(morning?.priorityTaskIds ?? []);
    setCommitments(morning?.commitments ?? '');
    setIntention(morning?.intention ?? '');
    setMNotes(morning?.notes ?? '');

    setEMood(evening?.mood ?? 3);
    setEEnergy(evening?.energy ?? 3);
    setWentWell(evening?.wentWell ?? '');
    setAccomplishments(evening?.accomplishments ?? '');
    setChallenges(evening?.challenges ?? '');
    setLearned(evening?.learned ?? '');
    setGratitude(evening?.gratitude ?? '');
    setJournal(evening?.journal ?? '');
  }, [date]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const togglePriorityTask = (taskId: string) => {
    setPriorityTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleSaveMorning = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMorning(true);
    try {
      const payload = {
        date,
        period: 'morning' as const,
        mood: mMood,
        energy: mEnergy,
        priorityTaskIds,
        commitments: commitments.trim() || undefined,
        intention: intention.trim() || undefined,
        notes: mNotes.trim() || undefined,
      };
      if (morningRecord) {
        await updateRecord<CheckInRecord>('checkIns', morningRecord.id, payload);
      } else {
        await createRecord<CheckInRecord>('checkIns', payload);
      }
      showToast({ title: 'Morning check-in saved', tone: 'success' });
      await loadData();
    } finally {
      setSavingMorning(false);
    }
  };

  const handleSaveEvening = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEvening(true);
    try {
      const payload = {
        date,
        period: 'evening' as const,
        mood: eMood,
        energy: eEnergy,
        wentWell: wentWell.trim() || undefined,
        accomplishments: accomplishments.trim() || undefined,
        challenges: challenges.trim() || undefined,
        learned: learned.trim() || undefined,
        gratitude: gratitude.trim() || undefined,
        journal: journal.trim() || undefined,
      };
      if (eveningRecord) {
        await updateRecord<CheckInRecord>('checkIns', eveningRecord.id, payload);
      } else {
        await createRecord<CheckInRecord>('checkIns', payload);
      }
      showToast({ title: 'Evening check-in saved', tone: 'success' });
      await loadData();
    } finally {
      setSavingEvening(false);
    }
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: 'var(--space-5)',
      }}
    >
      <Card>
        <CardHeader
          title="Morning Check-in"
          subtitle={morningRecord ? 'Recorded · editable' : 'Not recorded yet'}
          action={<Sun size={18} color="var(--accent-gold)" />}
        />
        <form
          onSubmit={handleSaveMorning}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
            <RatingButtons label="Mood (1–5)" value={mMood} onChange={setMMood} />
            <RatingButtons label="Energy (1–5)" value={mEnergy} onChange={setMEnergy} />
          </div>

          <Input
            label="Personal Intention"
            placeholder="What matters most today?"
            value={intention}
            onChange={(e) => setIntention(e.target.value)}
          />

          <Textarea
            label="Important Commitments"
            placeholder="Meetings, deadlines, or promises"
            value={commitments}
            onChange={(e) => setCommitments(e.target.value)}
            style={{ minHeight: 72 }}
          />

          <div className="ui-field">
            <span className="ui-field__label">Today's Priorities (from Tasks)</span>
            {tasks.length === 0 ? (
              <span className="ui-field__hint">
                No open tasks yet. Add tasks in the Tasks tab to link them here.
              </span>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                {tasks.map((task) => (
                  <label
                    key={task.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 'var(--text-sm)',
                      padding: '4px 6px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={priorityTaskIds.includes(task.id)}
                      onChange={() => togglePriorityTask(task.id)}
                    />
                    <span>{task.title}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <Textarea
            label="Notes (optional)"
            value={mNotes}
            onChange={(e) => setMNotes(e.target.value)}
            style={{ minHeight: 68 }}
          />

          <Button type="submit" variant="primary" loading={savingMorning}>
            {morningRecord ? 'Update Morning Check-in' : 'Save Morning Check-in'}
          </Button>
        </form>
      </Card>

      <Card>
        <CardHeader
          title="Evening Check-in"
          subtitle={eveningRecord ? 'Recorded · editable' : 'Not recorded yet'}
          action={<Moon size={18} color="var(--accent-sage)" />}
        />
        <form
          onSubmit={handleSaveEvening}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
            <RatingButtons label="Mood (1–5)" value={eMood} onChange={setEMood} />
            <RatingButtons label="Energy (1–5)" value={eEnergy} onChange={setEEnergy} />
          </div>

          <Textarea
            label="What went well"
            value={wentWell}
            onChange={(e) => setWentWell(e.target.value)}
            style={{ minHeight: 68 }}
          />
          <Textarea
            label="Accomplishments"
            value={accomplishments}
            onChange={(e) => setAccomplishments(e.target.value)}
            style={{ minHeight: 68 }}
          />
          <Textarea
            label="Challenges"
            value={challenges}
            onChange={(e) => setChallenges(e.target.value)}
            style={{ minHeight: 68 }}
          />
          <Input
            label="What was learned"
            value={learned}
            onChange={(e) => setLearned(e.target.value)}
          />
          <Input
            label="Gratitude (optional)"
            value={gratitude}
            onChange={(e) => setGratitude(e.target.value)}
          />
          <Textarea
            label="Journal Entry"
            placeholder="Free-writing reflection for the day…"
            value={journal}
            onChange={(e) => setJournal(e.target.value)}
          />

          <Button type="submit" variant="sage" loading={savingEvening}>
            {eveningRecord ? 'Update Evening Check-in' : 'Save Evening Check-in'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
