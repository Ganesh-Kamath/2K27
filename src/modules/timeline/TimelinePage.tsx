import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { Button, Card, CardHeader, DateInput, EmptyState } from '@/components/ui';
import { MediaGallery } from '@/components/MediaGallery';
import { loadAllActiveSnapshot, type FullSnapshot } from '@/services/recordsLoader';
import { formatDisplayDate, formatMinutesAsHoursMinutes, getMonthKey, todayIsoDate } from '@/utils/date';

type TimelineView = 'day' | 'month' | 'year';

export function TimelinePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawView = searchParams.get('view');
  const view: TimelineView = rawView === 'month' || rawView === 'year' ? rawView : 'day';
  const selectedDate = searchParams.get('date') ?? todayIsoDate();
  const selectedYear = Number.parseInt(selectedDate.slice(0, 4), 10) || new Date().getFullYear();

  const [snapshot, setSnapshot] = useState<FullSnapshot | null>(null);

  useEffect(() => {
    void loadAllActiveSnapshot().then(setSnapshot);
  }, []);

  const setViewAndDate = (nextView: TimelineView, nextDate: string) => {
    setSearchParams({ view: nextView, date: nextDate });
  };

  const dayData = useMemo(() => {
    if (!snapshot) return null;
    const vis = <T extends { date: string; timelineVisible?: boolean }>(arr: T[]) =>
      arr.filter((r) => r.date === selectedDate && r.timelineVisible !== false);

    return {
      checkIns: vis(snapshot.checkIns),
      memories: vis(snapshot.memories),
      activities: vis(snapshot.activities),
      tasks: vis(snapshot.tasks),
      habitCompletions: vis(snapshot.habitCompletions).filter((h) => h.completed),
      workouts: vis(snapshot.workouts),
      sleepRecords: vis(snapshot.sleepRecords),
      bodyProgress: vis(snapshot.bodyProgress),
      financeTransactions: vis(snapshot.financeTransactions),
      placeVisits: vis(snapshot.placeVisits),
    };
  }, [snapshot, selectedDate]);

  const monthDays = useMemo(() => {
    if (!snapshot) return [];
    const monthKey = getMonthKey(selectedDate);
    const counts = new Map<string, number>();
    const add = (rows: { date: string; timelineVisible?: boolean }[]) => {
      for (const r of rows) {
        if (r.timelineVisible === false) continue;
        if (getMonthKey(r.date) === monthKey) {
          counts.set(r.date, (counts.get(r.date) ?? 0) + 1);
        }
      }
    };
    add(snapshot.checkIns);
    add(snapshot.memories);
    add(snapshot.activities);
    add(snapshot.workouts);
    add(snapshot.sleepRecords);
    add(snapshot.placeVisits);
    add(snapshot.financeTransactions);

    return Array.from(counts.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [snapshot, selectedDate]);

  const yearMonths = useMemo(() => {
    if (!snapshot) return [];
    const months = Array.from({ length: 12 }, (_, i) => {
      const mKey = `${selectedYear}-${String(i + 1).padStart(2, '0')}`;
      const count =
        snapshot.checkIns.filter((r) => getMonthKey(r.date) === mKey).length +
        snapshot.memories.filter((r) => getMonthKey(r.date) === mKey).length +
        snapshot.activities.filter((r) => getMonthKey(r.date) === mKey).length +
        snapshot.workouts.filter((r) => getMonthKey(r.date) === mKey).length +
        snapshot.placeVisits.filter((r) => getMonthKey(r.date) === mKey).length;
      return { monthKey: mKey, count };
    });
    return months;
  }, [snapshot, selectedYear]);

  return (
    <>
      <PageHeader
        eyebrow="Reflect"
        title="Timeline"
        subtitle="Calendar-first multi-year archive."
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Button
              variant="secondary"
              size="sm"
              iconOnly
              aria-label="Previous year"
              onClick={() =>
                setViewAndDate(view, `${selectedYear - 1}${selectedDate.slice(4)}`)
              }
            >
              <ChevronLeft size={15} />
            </Button>
            <span className="font-mono tabular-nums" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
              {selectedYear}
            </span>
            <Button
              variant="secondary"
              size="sm"
              iconOnly
              aria-label="Next year"
              onClick={() =>
                setViewAndDate(view, `${selectedYear + 1}${selectedDate.slice(4)}`)
              }
            >
              <ChevronRight size={15} />
            </Button>
            <div style={{ width: 155 }}>
              <DateInput
                aria-label="Jump to date"
                value={selectedDate}
                onChange={(e) => setViewAndDate(view, e.target.value || todayIsoDate())}
              />
            </div>
          </div>
        }
      />

      <div style={{ display: 'flex', gap: 8, marginBottom: 'var(--space-5)' }}>
        {(['day', 'month', 'year'] as const).map((v) => (
          <Button
            key={v}
            size="sm"
            variant={view === v ? 'primary' : 'secondary'}
            onClick={() => setViewAndDate(v, selectedDate)}
            style={{ textTransform: 'capitalize' }}
          >
            {v}
          </Button>
        ))}
      </div>

      {!snapshot ? (
        <p style={{ color: 'var(--text-secondary)' }}>Loading timeline…</p>
      ) : view === 'day' && dayData ? (
        dayData.checkIns.length +
          dayData.memories.length +
          dayData.activities.length +
          dayData.tasks.length +
          dayData.habitCompletions.length +
          dayData.workouts.length +
          dayData.sleepRecords.length +
          dayData.bodyProgress.length +
          dayData.financeTransactions.length +
          dayData.placeVisits.length ===
        0 ? (
          <EmptyState
            icon={<CalendarRange size={20} />}
            title={`Nothing recorded on ${formatDisplayDate(selectedDate)}`}
            description="Select another date or capture a check-in, moment, workout, or activity."
          />
        ) : (
          <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
            {dayData.checkIns.length > 0 ? (
              <Card>
                <CardHeader
                  title="Check-ins"
                  action={
                    <Link
                      to={`/daily-life?tab=check-ins&date=${selectedDate}`}
                      style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}
                    >
                      Open Check-ins →
                    </Link>
                  }
                />
                <div style={{ display: 'grid', gap: 10 }}>
                  {dayData.checkIns.map((c) => (
                    <div key={c.id} style={{ fontSize: 'var(--text-sm)' }}>
                      <strong style={{ textTransform: 'capitalize', color: 'var(--accent-gold)' }}>
                        {c.period}:
                      </strong>{' '}
                      Mood {c.mood}/5 · Energy {c.energy}/5
                      {c.intention ? ` · Intention: "${c.intention}"` : ''}
                      {c.journal ? ` · ${c.journal}` : ''}
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            {dayData.memories.length > 0 ? (
              <Card>
                <CardHeader
                  title="Moments"
                  action={
                    <Link
                      to="/moments"
                      style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}
                    >
                      Open Moments →
                    </Link>
                  }
                />
                <div style={{ display: 'grid', gap: 12 }}>
                  {dayData.memories.map((m) => (
                    <div key={m.id}>
                      <div style={{ fontWeight: 600 }}>{m.title || 'Untitled Moment'}</div>
                      {m.caption ? (
                        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                          {m.caption}
                        </p>
                      ) : null}
                      {m.mediaIds.length > 0 ? (
                        <div style={{ marginTop: 8 }}>
                          <MediaGallery mediaIds={m.mediaIds} height={140} />
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            {(dayData.activities.length > 0 || dayData.workouts.length > 0 || dayData.sleepRecords.length > 0) ? (
              <Card>
                <CardHeader
                  title="Activities, Fitness & Sleep"
                  action={
                    <div style={{ display: 'flex', gap: 10, fontSize: 'var(--text-xs)' }}>
                      {dayData.activities.length > 0 ? (
                        <Link
                          to={`/daily-life?tab=activities&date=${selectedDate}`}
                          style={{ color: 'var(--accent-gold)' }}
                        >
                          Activities →
                        </Link>
                      ) : null}
                      {(dayData.workouts.length > 0 || dayData.sleepRecords.length > 0) ? (
                        <Link to="/fitness" style={{ color: 'var(--accent-gold)' }}>
                          Fitness →
                        </Link>
                      ) : null}
                    </div>
                  }
                />
                <div style={{ display: 'grid', gap: 6, fontSize: 'var(--text-sm)' }}>
                  {dayData.activities.map((a) => (
                    <div key={a.id}>
                      Activity: <strong>{a.title}</strong> ({a.category}
                      {a.durationMinutes ? ` · ${formatMinutesAsHoursMinutes(a.durationMinutes)}` : ''})
                    </div>
                  ))}
                  {dayData.workouts.map((w) => (
                    <div key={w.id}>
                      Workout: <strong>{w.customLabel || w.type}</strong> (
                      {formatMinutesAsHoursMinutes(w.durationMinutes)}
                      {w.distanceKm ? ` · ${w.distanceKm} km` : ''})
                    </div>
                  ))}
                  {dayData.sleepRecords.map((s) => (
                    <div key={s.id}>
                      Sleep: <strong>{formatMinutesAsHoursMinutes(s.durationMinutes)}</strong> (
                      {s.bedtime} → {s.wakeTime})
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            {(dayData.tasks.length > 0 || dayData.habitCompletions.length > 0 || dayData.placeVisits.length > 0 || dayData.financeTransactions.length > 0) ? (
              <Card>
                <CardHeader
                  title="Tasks, Habits, Places & Finance"
                  action={
                    <div style={{ display: 'flex', gap: 10, fontSize: 'var(--text-xs)' }}>
                      {(dayData.tasks.length > 0 || dayData.habitCompletions.length > 0) ? (
                        <Link
                          to={`/daily-life?tab=tasks&date=${selectedDate}`}
                          style={{ color: 'var(--accent-gold)' }}
                        >
                          Daily Life →
                        </Link>
                      ) : null}
                      {dayData.placeVisits.length > 0 ? (
                        <Link to="/places" style={{ color: 'var(--accent-gold)' }}>
                          Places →
                        </Link>
                      ) : null}
                      {dayData.financeTransactions.length > 0 ? (
                        <Link to="/finance?tab=transactions" style={{ color: 'var(--accent-gold)' }}>
                          Finance →
                        </Link>
                      ) : null}
                    </div>
                  }
                />
                <div style={{ display: 'grid', gap: 6, fontSize: 'var(--text-sm)' }}>
                  {dayData.tasks.map((t) => (
                    <div key={t.id}>
                      Task ({t.completed ? 'Done' : 'Open'}): {t.title}
                    </div>
                  ))}
                  {dayData.habitCompletions.length > 0 ? (
                    <div>Habits completed: {dayData.habitCompletions.length}</div>
                  ) : null}
                  {dayData.placeVisits.map((v) => (
                    <div key={v.id}>Place Visit: {v.experience}</div>
                  ))}
                  {dayData.financeTransactions.map((tx) => (
                    <div key={tx.id}>
                      Finance ({tx.type}): {tx.description} — {tx.amount}
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}
          </div>
        )
      ) : view === 'month' ? (
        monthDays.length === 0 ? (
          <EmptyState title="No records in this month" description="Switch months or add entries to see them here." />
        ) : (
          <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
            {monthDays.map(([d, count]) => (
              <Card
                key={d}
                style={{ padding: 'var(--space-3) var(--space-4)', cursor: 'pointer' }}
                onClick={() => setViewAndDate('day', d)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="font-serif" style={{ fontSize: 'var(--text-md)' }}>
                    {formatDisplayDate(d)}
                  </span>
                  <span className="tabular-nums" style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
                    {count} records →
                  </span>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
            gap: 'var(--space-3)',
          }}
        >
          {yearMonths.map((m) => (
            <Card
              key={m.monthKey}
              style={{ padding: 'var(--space-4)', cursor: 'pointer' }}
              onClick={() => setViewAndDate('month', `${m.monthKey}-01`)}
            >
              <div className="font-serif" style={{ fontSize: 'var(--text-md)', fontWeight: 500 }}>
                {new Intl.DateTimeFormat('en-US', { month: 'long' }).format(
                  new Date(`${m.monthKey}-01T12:00:00`)
                )}
              </div>
              <div className="tabular-nums" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 4 }}>
                {m.count} timeline entries
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
