import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@/app/providers/ThemeProvider';
import { ToastProvider } from '@/app/providers/ToastProvider';
import { AppShell } from '@/app/layout/AppShell';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { LoadingState } from '@/components/ui';
import { startAutoSync } from '@/services/syncService';

const HomePage = lazy(() => import('@/modules/home/HomePage').then((m) => ({ default: m.HomePage })));
const DailyLifePage = lazy(() =>
  import('@/modules/daily-life/DailyLifePage').then((m) => ({ default: m.DailyLifePage }))
);
const MomentsPage = lazy(() =>
  import('@/modules/moments/MomentsPage').then((m) => ({ default: m.MomentsPage }))
);
const FitnessPage = lazy(() =>
  import('@/modules/fitness/FitnessPage').then((m) => ({ default: m.FitnessPage }))
);
const FinancePage = lazy(() =>
  import('@/modules/finance/FinancePage').then((m) => ({ default: m.FinancePage }))
);
const GoalsPage = lazy(() =>
  import('@/modules/goals/GoalsPage').then((m) => ({ default: m.GoalsPage }))
);
const TimelinePage = lazy(() =>
  import('@/modules/timeline/TimelinePage').then((m) => ({ default: m.TimelinePage }))
);
const PlacesPage = lazy(() =>
  import('@/modules/places/PlacesPage').then((m) => ({ default: m.PlacesPage }))
);
const SettingsPage = lazy(() =>
  import('@/modules/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

export function AppRoutes() {
  return (
    <AppShell>
      <ErrorBoundary>
        <Suspense fallback={<LoadingState title="Loading view…" />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/daily-life" element={<DailyLifePage />} />
            <Route path="/moments" element={<MomentsPage />} />
            <Route path="/fitness" element={<FitnessPage />} />
            <Route path="/finance" element={<FinancePage />} />
            <Route path="/goals" element={<GoalsPage />} />
            <Route path="/timeline" element={<TimelinePage />} />
            <Route path="/places" element={<PlacesPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}

export function App() {
  useEffect(() => {
    return startAutoSync();
  }, []);

  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}
