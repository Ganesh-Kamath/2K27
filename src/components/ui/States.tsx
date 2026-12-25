import type { ReactNode } from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import { Button } from './Button';
import './ui.css';

interface StateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, description, icon, actionLabel, onAction }: StateProps) {
  return (
    <div className="ui-state">
      <div className="ui-state__icon">{icon ?? <Inbox size={20} />}</div>
      <div className="ui-state__title">{title}</div>
      {description ? <p className="ui-state__description">{description}</p> : null}
      {actionLabel && onAction ? (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

export function LoadingState({ title = 'Loading…', description }: { title?: string; description?: string }) {
  return (
    <div className="ui-state" role="status" aria-live="polite">
      <div className="ui-state__icon">
        <span className="ui-spinner" aria-hidden="true" />
      </div>
      <div className="ui-state__title">{title}</div>
      {description ? <p className="ui-state__description">{description}</p> : null}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  description,
  actionLabel = 'Try again',
  onAction,
}: Omit<StateProps, 'icon'>) {
  return (
    <div className="ui-state ui-state--error" role="alert">
      <div className="ui-state__icon">
        <AlertTriangle size={20} />
      </div>
      <div className="ui-state__title">{title}</div>
      {description ? <p className="ui-state__description">{description}</p> : null}
      {actionLabel && onAction ? (
        <Button variant="secondary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
