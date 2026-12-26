import { describe, expect, it, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@/app/providers/ThemeProvider';
import { ToastProvider } from '@/app/providers/ToastProvider';
import { AppRoutes } from '@/app/App';

function renderAt(initialEntry: string) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Phase 1: Application Shell, Navigation & Theme', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('renders Home and all primary navigation destinations', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Daily Life' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Moments' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Fitness' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Finance' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Goals & Bucket List' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Timeline' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Places' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument();
  });

  it('navigates between modules and persists theme preference', async () => {
    renderAt('/settings');
    expect(await screen.findByRole('heading', { name: 'Settings' }, { timeout: 5000 })).toBeInTheDocument();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    const lightBtn = screen.getByRole('button', { name: /Light/i });
    fireEvent.click(lightBtn);

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem('2k27_theme_preference')).toBe('light');
  });
});
