import { useNavigate } from 'react-router-dom';
import type { DayActivityScore } from '@/modules/home/heatmapUtils';
import { formatDisplayDate } from '@/utils/date';

interface ActivityHeatmapProps {
  year: number;
  days: DayActivityScore[];
  activeDays: number;
  longestStreak: number;
}

const LEVEL_COLORS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'var(--bg-subtle)',
  1: 'rgba(125, 155, 132, 0.28)',
  2: 'rgba(125, 155, 132, 0.55)',
  3: 'rgba(212, 175, 106, 0.65)',
  4: 'var(--accent-gold)',
};

export function ActivityHeatmap({
  year,
  days,
  activeDays,
  longestStreak,
}: ActivityHeatmapProps) {
  const navigate = useNavigate();

  const firstDayOfWeek = new Date(year, 0, 1).getDay(); // 0 = Sun
  const padded: (DayActivityScore | null)[] = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...days,
  ];

  const weeks: (DayActivityScore | null)[][] = [];
  for (let i = 0; i < padded.length; i += 7) {
    weeks.push(padded.slice(i, i + 7));
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <div
        className="tabular-nums"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: 'var(--text-xs)',
          color: 'var(--text-secondary)',
        }}
      >
        <span>
          <strong>{activeDays}</strong> active days in {year} · Longest streak:{' '}
          <strong>{longestStreak}</strong>d
        </span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                backgroundColor: LEVEL_COLORS[lvl],
                border: '1px solid var(--border-subtle)',
                display: 'inline-block',
              }}
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
        <div style={{ display: 'inline-flex', gap: 3 }}>
          {weeks.map((week, wIdx) => (
            <div key={wIdx} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {week.map((day, dIdx) =>
                day ? (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => navigate(`/timeline?view=day&date=${day.date}`)}
                    title={`${formatDisplayDate(day.date)}: ${day.totalEntries} records (score ${day.rawScore})`}
                    aria-label={`${formatDisplayDate(day.date)}, ${day.totalEntries} records`}
                    style={{
                      width: 11,
                      height: 11,
                      padding: 0,
                      borderRadius: 2,
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: LEVEL_COLORS[day.level],
                      cursor: 'pointer',
                    }}
                  />
                ) : (
                  <span key={`empty-${wIdx}-${dIdx}`} style={{ width: 11, height: 11 }} />
                )
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
