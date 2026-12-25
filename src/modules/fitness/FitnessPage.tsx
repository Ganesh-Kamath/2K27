import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui';
import { FitnessDashboardTab } from './FitnessDashboardTab';
import { WorkoutsTab } from './WorkoutsTab';
import { BodyProgressTab } from './BodyProgressTab';
import { SleepTab } from './SleepTab';
import { TargetsAndPRsTab } from './TargetsAndPRsTab';

type FitnessTab = 'dashboard' | 'workouts' | 'body' | 'sleep' | 'targets';

export function FitnessPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: FitnessTab =
    rawTab === 'workouts' || rawTab === 'body' || rawTab === 'sleep' || rawTab === 'targets'
      ? rawTab
      : 'dashboard';

  return (
    <>
      <PageHeader
        eyebrow="Physical Progress"
        title="Fitness"
        subtitle="Workouts, January 1 body baseline, sleep tracking, and personal records."
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: 'var(--space-5)' }}>
        {(
          [
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'workouts', label: 'Workouts' },
            { id: 'body', label: 'Body Progress' },
            { id: 'sleep', label: 'Sleep' },
            { id: 'targets', label: 'Targets & PRs' },
          ] as const
        ).map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={activeTab === tab.id ? 'sage' : 'secondary'}
            onClick={() => setSearchParams({ tab: tab.id })}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === 'dashboard' ? <FitnessDashboardTab /> : null}
      {activeTab === 'workouts' ? <WorkoutsTab /> : null}
      {activeTab === 'body' ? <BodyProgressTab /> : null}
      {activeTab === 'sleep' ? <SleepTab /> : null}
      {activeTab === 'targets' ? <TargetsAndPRsTab /> : null}
    </>
  );
}
