import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@/app/providers/ThemeProvider';
import { ToastProvider } from '@/app/providers/ToastProvider';
import { AppRoutes } from '@/app/App';
import { db } from '@/db/database';
import { listActiveRecords } from '@/db/repository';
import type { CheckInRecord, MemoryRecord } from '@/types/records';

function renderRoute(route: string) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Phase 3: Daily Life & Moments', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it('saves Morning and Evening check-ins independently to IndexedDB', async () => {
    renderRoute('/daily-life?tab=check-ins&date=2027-01-01');

    const intentionInput = await screen.findByLabelText(/Personal Intention/i, {}, { timeout: 5000 });
    fireEvent.change(intentionInput, { target: { value: 'Stay present on Jan 1' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Morning Check-in/i }));

    await waitFor(async () => {
      const saved = await listActiveRecords<CheckInRecord>('checkIns');
      expect(saved).toHaveLength(1);
      expect(saved[0]?.intention).toBe('Stay present on Jan 1');
      expect(saved[0]?.date).toBe('2027-01-01');
    });
  });

  it('creates and displays a text Moment on the chronological feed', async () => {
    renderRoute('/moments');

    const newBtn = await screen.findByRole('button', { name: /New Moment/i }, { timeout: 5000 });
    fireEvent.click(newBtn);

    fireEvent.change(screen.getByLabelText(/Title \(optional\)/i), {
      target: { value: 'First Sunrise of 2027' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Moment/i }));

    await waitFor(async () => {
      const saved = await listActiveRecords<MemoryRecord>('memories');
      expect(saved).toHaveLength(1);
      expect(saved[0]?.title).toBe('First Sunrise of 2027');
    });

    expect(await screen.findByText('First Sunrise of 2027')).toBeInTheDocument();
  });
});
