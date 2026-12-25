import type { ReactNode } from 'react';
import { Card, EmptyState } from '@/components/ui';

interface ModuleStatusNoticeProps {
  phase: string;
  title: string;
  description: string;
  icon: ReactNode;
  plannedCapabilities: string[];
}

export function ModuleStatusNotice({
  phase,
  title,
  description,
  icon,
  plannedCapabilities,
}: ModuleStatusNoticeProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <EmptyState icon={icon} title={title} description={description} />
      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 'var(--space-3)',
          }}
        >
          <h2 style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>Implementation Scope</h2>
          <span
            style={{
              fontSize: 'var(--text-xs)',
              color: 'var(--accent-gold)',
              backgroundColor: 'var(--accent-gold-soft)',
              padding: '2px 8px',
              borderRadius: 'var(--radius-sm)',
              fontWeight: 500,
            }}
          >
            {phase}
          </span>
        </div>
        <ul
          style={{
            margin: 0,
            paddingLeft: 'var(--space-5)',
            color: 'var(--text-secondary)',
            fontSize: 'var(--text-sm)',
            display: 'grid',
            gap: '6px',
          }}
        >
          {plannedCapabilities.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
