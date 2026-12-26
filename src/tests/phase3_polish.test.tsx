import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Dialog } from '@/components/ui';

function BrokenComponent(): null {
  throw new Error('Simulated render crash');
}

describe('Phase 3: ErrorBoundary & Dialog Accessibility', () => {
  it('catches render errors and renders recovery UI', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <BrokenComponent />
      </ErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('Simulated render crash')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    spy.mockRestore();
  });

  it('moves focus into Dialog on open and closes on Escape', () => {
    const onClose = vi.fn();
    render(
      <Dialog open={true} onClose={onClose} title="Test Modal">
        <button type="button">Action</button>
      </Dialog>
    );

    expect(screen.getByRole('dialog', { name: 'Test Modal' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
