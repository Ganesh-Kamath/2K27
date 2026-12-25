import { useState } from 'react';

export interface ChartPoint {
  label: string;
  value: number;
}

interface SimpleLineChartProps {
  points: ChartPoint[];
  unit?: string;
  accentColor?: string;
  height?: number;
}

export function SimpleLineChart({
  points,
  unit = '',
  accentColor = 'var(--accent-sage)',
  height = 160,
}: SimpleLineChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', padding: '12px 0' }}>
        Not enough data points yet.
      </div>
    );
  }

  const width = 480;
  const padX = 24;
  const padY = 20;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || 1;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (p.value - minVal) / range) * (height - padY * 2);
    return { x, y, ...p };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : coords[coords.length - 1];

  return (
    <div>
      {activePoint ? (
        <div
          className="tabular-nums"
          style={{
            fontSize: 'var(--text-xs)',
            color: 'var(--text-secondary)',
            marginBottom: 6,
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>{activePoint.label}</span>
          <strong style={{ color: 'var(--text-primary)' }}>
            {activePoint.value}
            {unit ? ` ${unit}` : ''}
          </strong>
        </div>
      ) : null}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        role="img"
        aria-label="Trend chart"
      >
        <polyline
          fill="none"
          stroke={accentColor}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {coords.map((c, idx) => (
          <circle
            key={`${c.label}-${idx}`}
            cx={c.x}
            cy={c.y}
            r={hoveredIdx === idx ? 5.5 : 3.5}
            fill={accentColor}
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
          />
        ))}
      </svg>
    </div>
  );
}
