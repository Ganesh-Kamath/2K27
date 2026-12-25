import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Camera,
  Dumbbell,
  Eye,
  EyeOff,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { Button, Card, CardHeader, Dialog, Select } from '@/components/ui';
import { ActivityHeatmap } from '@/components/ActivityHeatmap';
import { db } from '@/db/database';
import { loadAllActiveSnapshot, type FullSnapshot } from '@/services/recordsLoader';
import { computeGlobalLongestStreak, computeYearHeatmap } from './heatmapUtils';
import { evaluateMonthlyChallenges } from './challenges';
import { computeFinancialSummary, formatCurrency } from '@/modules/finance/financeUtils';
import { formatDisplayDate, formatMinutesAsHoursMinutes, getMonthKey, nowIsoUtc, todayIsoDate } from '@/utils/date';
import { useToast } from '@/app/providers/ToastProvider';

export type WidgetId =
  | 'today_overview'
  | 'quick_capture'
  | 'heatmap'
  | 'recent_moments'
  | 'fitness_overview'
  | 'finance_overview'
  | 'goals_progress'
  | 'insights'
  | 'challenges';

export interface WidgetConfig {
  id: WidgetId;
  label: string;
  visible: boolean;
  span: 'half' | 'full';
}

const DEFAULT_DESKTOP_LAYOUT: WidgetConfig[] = [
  { id: 'today_overview', label: "Today's Overview", visible: true, span: 'half' },
  { id: 'quick_capture', label: 'Quick Capture', visible: true, span: 'half' },
  { id: 'heatmap', label: 'Annual Activity Heatmap', visible: true, span: 'full' },
  { id: 'recent_moments', label: 'Recent Moments', visible: true, span: 'half' },
  { id: 'fitness_overview', label: 'Fitness Overview', visible: true, span: 'half' },
  { id: 'finance_overview', label: 'Finance Overview', visible: true, span: 'half' },
  { id: 'goals_progress', label: 'Goals & Bucket List', visible: true, span: 'half' },
  { id: 'insights', label: 'Insights & Statistics', visible: true, span: 'half' },
  { id: 'challenges', label: 'Monthly Challenges & Badges', visible: true, span: 'half' },
];

const DEFAULT_MOBILE_LAYOUT: WidgetConfig[] = DEFAULT_DESKTOP_LAYOUT.map((w) => ({
  ...w,
  span: 'full',
}));

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage() {
  const { showToast } = useToast();
  const [snapshot, setSnapshot] = useState<FullSnapshot | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 900 : false
  );
  const [desktopLayout, setDesktopLayout] = useState<WidgetConfig[]>(DEFAULT_DESKTOP_LAYOUT);
  const [mobileLayout, setMobileLayout] = useState<WidgetConfig[]>(DEFAULT_MOBILE_LAYOUT);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [customizerTarget, setCustomizerTarget] = useState<'desktop' | 'mobile'>('desktop');
  const [heatmapYear, setHeatmapYear] = useState<number>(new Date().getFullYear());

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const loadDashboard = useCallback(async () => {
    const [data, dSetting, mSetting] = await Promise.all([
      loadAllActiveSnapshot(),
      db.settings.get('dashboard_layout_desktop'),
      db.settings.get('dashboard_layout_mobile'),
    ]);
    setSnapshot(data);
    if (Array.isArray(dSetting?.value)) {
      setDesktopLayout(dSetting.value as WidgetConfig[]);
    }
    if (Array.isArray(mSetting?.value)) {
      setMobileLayout(mSetting.value as WidgetConfig[]);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const activeLayout = isMobile ? mobileLayout : desktopLayout;

  const saveLayout = async (target: 'desktop' | 'mobile', next: WidgetConfig[]) => {
    if (target === 'desktop') setDesktopLayout(next);
    else setMobileLayout(next);

    await db.settings.put({
      key: target === 'desktop' ? 'dashboard_layout_desktop' : 'dashboard_layout_mobile',
      value: next,
      updatedAt: nowIsoUtc(),
    });
  };

  const today = todayIsoDate();
  const currentMonth = getMonthKey(today);

  const heatmap = useMemo(() => {
    if (!snapshot) return { days: [], activeDays: 0, longestStreak: 0 };
    return computeYearHeatmap(heatmapYear, snapshot);
  }, [snapshot, heatmapYear]);

  const challenges = useMemo(() => {
    if (!snapshot) return [];
    return evaluateMonthlyChallenges(currentMonth, snapshot);
  }, [snapshot, currentMonth]);

  const insights = useMemo(() => {
    if (!snapshot) return null;
    const allDates = new Set<string>([
      ...snapshot.checkIns.map((r) => r.date),
      ...snapshot.memories.map((r) => r.date),
      ...snapshot.activities.map((r) => r.date),
      ...snapshot.workouts.map((r) => r.date),
      ...snapshot.sleepRecords.map((r) => r.date),
      ...snapshot.financeTransactions.map((r) => r.date),
    ]);

    const categoryCounts = new Map<string, number>();
    for (const act of snapshot.activities) {
      categoryCounts.set(act.category, (categoryCounts.get(act.category) ?? 0) + 1);
    }
    const topCategory = Array.from(categoryCounts.entries()).sort((a, b) => b[1] - a[1])[0];

    return {
      daysDocumented: allDates.size,
      longestStreak: computeGlobalLongestStreak(allDates),
      topCategory: topCategory ? `${topCategory[0]} (${topCategory[1]})` : 'No activities yet',
      completedGoals: snapshot.goals.filter((g) => g.status === 'completed').length,
      totalGoals: snapshot.goals.length,
    };
  }, [snapshot]);

  const renderWidget = (w: WidgetConfig) => {
    if (!snapshot || !w.visible) return null;

    const spanStyle =
      !isMobile && w.span === 'full' ? { gridColumn: '1 / -1' } : undefined;

    if (w.id === 'today_overview') {
      const todayCheckIns = snapshot.checkIns.filter((c) => c.date === today);
      const morningDone = todayCheckIns.some((c) => c.period === 'morning');
      const eveningDone = todayCheckIns.some((c) => c.period === 'evening');
      const openTodayTasks = snapshot.tasks.filter(
        (t) => !t.completed && (t.dueDate === today || t.date === today)
      );

      return (
        <Card key={w.id} style={spanStyle}>
          <CardHeader
            title="Today's Overview"
            subtitle={formatDisplayDate(today)}
            action={
              <Link to="/daily-life" style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
                Open Daily Life →
              </Link>
            }
          />
          <div style={{ display: 'grid', gap: 10, fontSize: 'var(--text-sm)' }}>
            <div>
              Check-ins:{' '}
              <strong>
                Morning {morningDone ? '✓' : '· Pending'} · Evening {eveningDone ? '✓' : '· Pending'}
              </strong>
            </div>
            <div>
              Today's open tasks: <strong className="tabular-nums">{openTodayTasks.length}</strong>
              {openTodayTasks.slice(0, 3).map((t) => (
                <div key={t.id} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginTop: 2 }}>
                  • {t.title}
                </div>
              ))}
            </div>
          </div>
        </Card>
      );
    }

    if (w.id === 'quick_capture') {
      return (
        <Card key={w.id} style={spanStyle}>
          <CardHeader title="Quick Capture" subtitle="Jump straight to recording." />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <Link to="/daily-life?tab=check-ins">
              <Button variant="secondary" style={{ width: '100%', justifyContent: 'flex-start' }}>
                <Sun size={15} />
                Check-in
              </Button>
            </Link>
            <Link to="/moments">
              <Button variant="secondary" style={{ width: '100%', justifyContent: 'flex-start' }}>
                <Camera size={15} />
                Moment
              </Button>
            </Link>
            <Link to="/fitness?tab=workouts">
              <Button variant="secondary" style={{ width: '100%', justifyContent: 'flex-start' }}>
                <Dumbbell size={15} />
                Workout
              </Button>
            </Link>
            <Link to="/finance?tab=transactions">
              <Button variant="secondary" style={{ width: '100%', justifyContent: 'flex-start' }}>
                <Wallet size={15} />
                Transaction
              </Button>
            </Link>
          </div>
        </Card>
      );
    }

    if (w.id === 'heatmap') {
      const yearOptions = Array.from(
        new Set([new Date().getFullYear(), 2027, 2028, ...snapshot.checkIns.map((c) => c.year)])
      )
        .sort((a, b) => b - a)
        .map((y) => ({ value: String(y), label: String(y) }));

      return (
        <Card key={w.id} style={spanStyle}>
          <CardHeader
            title="Annual Activity Heatmap"
            subtitle="Documentation intensity across the year. Click any square to open that day."
            action={
              <div style={{ width: 100 }}>
                <Select
                  aria-label="Heatmap year"
                  value={String(heatmapYear)}
                  onChange={(e) => setHeatmapYear(Number(e.target.value))}
                  options={yearOptions}
                />
              </div>
            }
          />
          <ActivityHeatmap
            year={heatmapYear}
            days={heatmap.days}
            activeDays={heatmap.activeDays}
            longestStreak={heatmap.longestStreak}
          />
        </Card>
      );
    }

    if (w.id === 'recent_moments') {
      const recent = [...snapshot.memories].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
      return (
        <Card key={w.id} style={spanStyle}>
          <CardHeader
            title="Recent Moments"
            action={
              <Link to="/moments" style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
                All Moments →
              </Link>
            }
          />
          {recent.length === 0 ? (
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>No moments captured yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {recent.map((m) => (
                <div key={m.id} style={{ fontSize: 'var(--text-sm)' }}>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
                    {formatDisplayDate(m.date)}
                  </span>{' '}
                  — {m.title || m.caption || 'Media Moment'}
                </div>
              ))}
            </div>
          )}
        </Card>
      );
    }

    if (w.id === 'fitness_overview') {
      const recentWorkouts = [...snapshot.workouts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2);
      const latestSleep = [...snapshot.sleepRecords].sort((a, b) => b.date.localeCompare(a.date))[0];
      return (
        <Card key={w.id} style={spanStyle}>
          <CardHeader
            title="Fitness Overview"
            action={
              <Link to="/fitness" style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-sage)' }}>
                Open Fitness →
              </Link>
            }
          />
          <div className="tabular-nums" style={{ display: 'grid', gap: 6, fontSize: 'var(--text-sm)' }}>
            <div>Total workouts logged: <strong>{snapshot.workouts.length}</strong></div>
            {recentWorkouts.map((wo) => (
              <div key={wo.id} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                {formatDisplayDate(wo.date)}: {wo.customLabel || wo.type} ({formatMinutesAsHoursMinutes(wo.durationMinutes)})
              </div>
            ))}
            {latestSleep ? (
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                Latest sleep ({formatDisplayDate(latestSleep.date)}): {formatMinutesAsHoursMinutes(latestSleep.durationMinutes)}
              </div>
            ) : null}
          </div>
        </Card>
      );
    }

    if (w.id === 'finance_overview') {
      const monthTxs = snapshot.financeTransactions.filter((t) => getMonthKey(t.date) === currentMonth);
      const summary = computeFinancialSummary(monthTxs);
      return (
        <Card key={w.id} style={spanStyle}>
          <CardHeader
            title="Finance Overview"
            subtitle="This month (transfers excluded)"
            action={
              <Link to="/finance" style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
                Open Finance →
              </Link>
            }
          />
          <div className="tabular-nums" style={{ display: 'grid', gap: 6, fontSize: 'var(--text-sm)' }}>
            <div>Income: <strong style={{ color: 'var(--accent-sage)' }}>{formatCurrency(summary.income)}</strong></div>
            <div>Expenses: <strong style={{ color: 'var(--status-danger)' }}>{formatCurrency(summary.expenses)}</strong></div>
            <div>Savings: <strong style={{ color: 'var(--accent-gold)' }}>{formatCurrency(summary.savings)}</strong></div>
          </div>
        </Card>
      );
    }

    if (w.id === 'goals_progress') {
      const completedGoals = snapshot.goals.filter((g) => g.status === 'completed').length;
      const completedBucket = snapshot.bucketItems.filter((b) => b.status === 'completed').length;
      return (
        <Card key={w.id} style={spanStyle}>
          <CardHeader
            title="Goals & Bucket List"
            action={
              <Link to="/goals" style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
                View Goals →
              </Link>
            }
          />
          <div className="tabular-nums" style={{ display: 'grid', gap: 6, fontSize: 'var(--text-sm)' }}>
            <div>Annual Goals: <strong>{completedGoals} / {snapshot.goals.length} completed</strong></div>
            <div>Bucket List: <strong>{completedBucket} / {snapshot.bucketItems.length} completed</strong></div>
          </div>
        </Card>
      );
    }

    if (w.id === 'insights' && insights) {
      return (
        <Card key={w.id} style={spanStyle}>
          <CardHeader title="Insights & Statistics" subtitle="Derived strictly from recorded data." />
          <div className="tabular-nums" style={{ display: 'grid', gap: 6, fontSize: 'var(--text-sm)' }}>
            <div>Total days documented: <strong>{insights.daysDocumented}</strong></div>
            <div>Longest recording streak: <strong>{insights.longestStreak} days</strong></div>
            <div>Top activity category: <strong>{insights.topCategory}</strong></div>
          </div>
        </Card>
      );
    }

    if (w.id === 'challenges') {
      return (
        <Card key={w.id} style={spanStyle}>
          <CardHeader
            title="Monthly Challenges & Badges"
            subtitle={currentMonth}
            action={<Award size={18} color="var(--accent-gold)" />}
          />
          <div style={{ display: 'grid', gap: 8 }}>
            {challenges.map((ch) => (
              <div
                key={ch.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 'var(--text-xs)',
                  padding: '6px 8px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <div>
                  <strong>{ch.title}</strong>{' '}
                  <span style={{ color: 'var(--accent-gold)' }}>({ch.rarity})</span>
                  <div style={{ color: 'var(--text-muted)' }}>{ch.description}</div>
                </div>
                <div className="tabular-nums" style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontWeight: 600 }}>{ch.status}</div>
                  <div style={{ color: 'var(--text-muted)' }}>
                    {ch.progress} / {ch.target}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      );
    }

    return null;
  };

  const editorList = customizerTarget === 'desktop' ? desktopLayout : mobileLayout;

  const moveWidget = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= editorList.length) return;
    const copy = [...editorList];
    const [moved] = copy.splice(index, 1);
    if (!moved) return;
    copy.splice(nextIdx, 0, moved);
    void saveLayout(customizerTarget, copy);
  };

  const toggleWidgetVisible = (id: WidgetId) => {
    const copy = editorList.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
    void saveLayout(customizerTarget, copy);
  };

  const toggleWidgetSpan = (id: WidgetId) => {
    const copy = editorList.map((w) =>
      w.id === id ? { ...w, span: w.span === 'full' ? ('half' as const) : ('full' as const) } : w
    );
    void saveLayout(customizerTarget, copy);
  };

  return (
    <>
      <PageHeader
        eyebrow="Personal Archive"
        title={getGreeting()}
        subtitle={`Today is ${formatDisplayDate(today)}.`}
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setCustomizerTarget(isMobile ? 'mobile' : 'desktop');
              setCustomizerOpen(true);
            }}
          >
            <SlidersHorizontal size={14} />
            Customise Dashboard
          </Button>
        }
      />

      {!snapshot ? (
        <p style={{ color: 'var(--text-secondary)' }}>Loading dashboard…</p>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
            gap: 'var(--space-4)',
          }}
        >
          {activeLayout.map(renderWidget)}
        </div>
      )}

      <Dialog
        open={customizerOpen}
        onClose={() => setCustomizerOpen(false)}
        title="Customise Dashboard Widgets"
        description="Desktop and mobile layouts are stored independently."
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <Button
                size="sm"
                variant={customizerTarget === 'desktop' ? 'primary' : 'secondary'}
                onClick={() => setCustomizerTarget('desktop')}
              >
                Desktop Layout
              </Button>
              <Button
                size="sm"
                variant={customizerTarget === 'mobile' ? 'primary' : 'secondary'}
                onClick={() => setCustomizerTarget('mobile')}
              >
                Mobile Layout
              </Button>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void saveLayout(
                  customizerTarget,
                  customizerTarget === 'desktop' ? DEFAULT_DESKTOP_LAYOUT : DEFAULT_MOBILE_LAYOUT
                );
                showToast({ title: 'Default layout restored', tone: 'info' });
              }}
            >
              <RotateCcw size={13} />
              Restore Default
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 6 }}>
            {editorList.map((w, idx) => (
              <div
                key={w.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: 500 }}>{w.label}</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {customizerTarget === 'desktop' ? (
                    <Button size="sm" variant="ghost" onClick={() => toggleWidgetSpan(w.id)}>
                      {w.span === 'full' ? 'Full' : 'Half'}
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={`Move ${w.label} up`}
                    disabled={idx === 0}
                    onClick={() => moveWidget(idx, -1)}
                  >
                    <ArrowUp size={13} />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={`Move ${w.label} down`}
                    disabled={idx === editorList.length - 1}
                    onClick={() => moveWidget(idx, 1)}
                  >
                    <ArrowDown size={13} />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={w.visible ? `Hide ${w.label}` : `Show ${w.label}`}
                    onClick={() => toggleWidgetVisible(w.id)}
                  >
                    {w.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Dialog>
    </>
  );
}
