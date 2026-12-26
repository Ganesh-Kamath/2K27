import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { Button, DateInput } from '@/components/ui';
import { todayIsoDate } from '@/utils/date';
import { CheckInsTab } from './CheckInsTab';
import { ActivitiesTab } from './ActivitiesTab';
import { TasksTab } from './TasksTab';
import { HabitsTab } from './HabitsTab';
import { DailySummaryTab } from './DailySummaryTab';

type DailyTab = 'check-ins' | 'activities' | 'tasks' | 'habits' | 'summary';

export function DailyLifePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: DailyTab =
    rawTab === 'activities' || rawTab === 'tasks' || rawTab === 'habits' || rawTab === 'summary'
      ? rawTab
      : 'check-ins';

  const paramDate = searchParams.get('date');
  const [selectedDate, setSelectedDate] = useState(paramDate ?? todayIsoDate());

  useEffect(() => {
    if (paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) {
      setSelectedDate(paramDate);
    }
  }, [paramDate]);

  return (
    <>
      <PageHeader
        eyebrow="Track & Organise"
        title="Daily Life"
        subtitle="Capture check-ins, activities, tasks, and habits for any date."
        actions={
          <div style={{ width: 170 }}>
            <DateInput
              aria-label="Selected date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || todayIsoDate())}
            />
          </div>
        }
      />

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 'var(--space-2)',
          marginBottom: 'var(--space-5)',
        }}
      >
        {(
          [
            { id: 'check-ins', label: 'Check-ins' },
            { id: 'activities', label: 'Activities & Timer' },
            { id: 'tasks', label: 'Tasks' },
            { id: 'habits', label: 'Habits' },
            { id: 'summary', label: 'Daily Summary' },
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

      {activeTab === 'check-ins' ? <CheckInsTab date={selectedDate} /> : null}
      {activeTab === 'activities' ? <ActivitiesTab date={selectedDate} /> : null}
      {activeTab === 'tasks' ? <TasksTab date={selectedDate} /> : null}
      {activeTab === 'habits' ? <HabitsTab date={selectedDate} /> : null}
      {activeTab === 'summary' ? <DailySummaryTab date={selectedDate} /> : null}
    </>
  );
}
