import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  HardDrive,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Upload,
} from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { Button, Card, CardHeader, Input } from '@/components/ui';
import { useTheme } from '@/app/providers/ThemeProvider';
import { useToast } from '@/app/providers/ToastProvider';
import type { ThemePreference } from '@/types/theme';
import { estimateStorageUsage } from '@/services/mediaService';
import {
  getSyncOverview,
  runSynchronisation,
  sendPasswordReset,
  signInWithEmail,
  signOutAccount,
  signUpWithEmail,
  type SyncOverview,
} from '@/services/syncService';
import {
  createBackupArchive,
  downloadBackupFile,
  restoreBackupArchive,
  validateBackupArchive,
} from '@/services/exportService';
import { formatDisplayDate } from '@/utils/date';
import { RecycleBinSection } from './RecycleBinSection';

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  description: string;
  icon: typeof Moon;
}[] = [
  {
    value: 'dark',
    label: 'Dark',
    description: 'Warm charcoal and espresso surfaces with ivory text.',
    icon: Moon,
  },
  {
    value: 'light',
    label: 'Light',
    description: 'Warm alabaster and ivory surfaces with espresso ink.',
    icon: Sun,
  },
  {
    value: 'system',
    label: 'System',
    description: 'Automatically follows your operating system preference.',
    icon: Monitor,
  },
];

function formatBytes(bytes: number | null): string {
  if (bytes === null) return 'Unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SettingsPage() {
  const { preference, resolvedTheme, setPreference } = useTheme();
  const { showToast } = useToast();

  const [storage, setStorage] = useState<{ usageBytes: number | null; quotaBytes: number | null }>({
    usageBytes: null,
    quotaBytes: null,
  });
  const [syncInfo, setSyncInfo] = useState<SyncOverview | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [authLoading, setAuthLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshDiagnostics = useCallback(async () => {
    const [usage, overview] = await Promise.all([estimateStorageUsage(), getSyncOverview()]);
    setStorage(usage);
    setSyncInfo(overview);
  }, []);

  useEffect(() => {
    void refreshDiagnostics();
  }, [refreshDiagnostics]);

  const handleSelectTheme = (next: ThemePreference) => {
    setPreference(next);
    showToast({
      title: 'Appearance updated',
      description: `Theme set to ${next}.`,
      tone: 'success',
    });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const archive = await createBackupArchive();
      const fileName = downloadBackupFile(archive);
      showToast({
        title: 'Backup exported',
        description: `Saved ${fileName} with ${archive.mediaBlobs.length} media files.`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Export failed',
        description: err instanceof Error ? err.message : 'Unable to export backup.',
        tone: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleRestoreFile = async (file: File | undefined) => {
    if (!file) return;
    setRestoring(true);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!validateBackupArchive(parsed)) {
        throw new Error('Selected file is not a valid 2K27 backup.');
      }
      const result = await restoreBackupArchive(parsed);
      await refreshDiagnostics();
      showToast({
        title: 'Backup restored',
        description: `Restored ${result.restoredRecords} records and ${result.restoredMedia} media files.`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Restore failed',
        description: err instanceof Error ? err.message : 'Invalid backup file.',
        tone: 'error',
      });
    } finally {
      setRestoring(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const result = await runSynchronisation();
      await refreshDiagnostics();
      showToast({
        title: 'Synchronisation finished',
        description: `Pushed ${result.pushed}, pulled ${result.pulled} (${result.failed} failed, ${result.conflicts} conflicts).`,
        tone: result.failed > 0 || result.conflicts > 0 ? 'error' : 'success',
      });
    } catch (err) {
      showToast({
        title: 'Sync failed',
        description: err instanceof Error ? err.message : 'Unable to sync.',
        tone: 'error',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    if (authMode !== 'reset' && !password) return;
    setAuthLoading(true);
    try {
      if (authMode === 'signin') {
        await signInWithEmail(email.trim(), password);
        setPassword('');
        await refreshDiagnostics();
        showToast({ title: 'Signed in', tone: 'success' });
      } else if (authMode === 'signup') {
        const res = await signUpWithEmail(email.trim(), password);
        setPassword('');
        await refreshDiagnostics();
        showToast({
          title: res.needsEmailConfirmation ? 'Check your email' : 'Account created',
          description: res.needsEmailConfirmation
            ? 'Confirm your email address before signing in.'
            : 'Signed in and ready to synchronise.',
          tone: 'success',
        });
      } else {
        await sendPasswordReset(email.trim());
        showToast({
          title: 'Reset link sent',
          description: 'Check your inbox for password reset instructions.',
          tone: 'info',
        });
        setAuthMode('signin');
      }
    } catch (err) {
      showToast({
        title: authMode === 'signup' ? 'Registration failed' : authMode === 'reset' ? 'Reset failed' : 'Sign-in failed',
        description: err instanceof Error ? err.message : 'Check credentials.',
        tone: 'error',
      });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    await refreshDiagnostics();
    showToast({ title: 'Signed out', tone: 'info' });
  };

  return (
    <>
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        subtitle="Manage appearance, local storage, synchronisation, and backups."
      />

      <div style={{ display: 'grid', gap: 'var(--space-5)' }}>
        <Card>
          <CardHeader
            title="Appearance"
            subtitle={`Active theme: ${resolvedTheme} (${preference} preference)`}
          />
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 'var(--space-3)',
            }}
          >
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = preference === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSelectTheme(option.value)}
                  aria-pressed={selected}
                  style={{
                    textAlign: 'left',
                    padding: 'var(--space-4)',
                    borderRadius: 'var(--radius-md)',
                    border: selected
                      ? '1px solid var(--accent-gold)'
                      : '1px solid var(--border-default)',
                    backgroundColor: selected ? 'var(--accent-gold-soft)' : 'var(--bg-subtle)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-2)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      color: selected ? 'var(--accent-gold)' : 'var(--text-primary)',
                      fontWeight: 600,
                      fontSize: 'var(--text-sm)',
                    }}
                  >
                    <span>{option.label}</span>
                    <Icon size={16} />
                  </div>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Storage & Cloud Synchronisation"
            subtitle="Local-first IndexedDB persistence with optional Supabase sync."
            action={
              <Button variant="ghost" size="sm" onClick={() => void refreshDiagnostics()}>
                <RefreshCw size={14} />
                Refresh
              </Button>
            }
          />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 'var(--space-3)',
              marginBottom: 'var(--space-4)',
            }}
          >
            <div
              style={{
                padding: 'var(--space-3)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                Local Storage Used
              </div>
              <div
                className="tabular-nums"
                style={{ fontSize: 'var(--text-md)', fontWeight: 600, marginTop: 4 }}
              >
                <HardDrive
                  size={14}
                  style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px' }}
                />
                {formatBytes(storage.usageBytes)}
              </div>
            </div>

            <div
              style={{
                padding: 'var(--space-3)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                Cloud Sync Status
              </div>
              <div
                style={{
                  fontSize: 'var(--text-md)',
                  fontWeight: 600,
                  marginTop: 4,
                  textTransform: 'capitalize',
                }}
              >
                {syncInfo?.configured ? (
                  <Cloud
                    size={14}
                    style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px' }}
                  />
                ) : (
                  <CloudOff
                    size={14}
                    style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px' }}
                  />
                )}
                {syncInfo?.state ?? 'Checking…'}
              </div>
            </div>

            <div
              style={{
                padding: 'var(--space-3)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                Pending / Failed Queue
              </div>
              <div className="tabular-nums" style={{ fontSize: 'var(--text-md)', fontWeight: 600, marginTop: 4 }}>
                {syncInfo?.pendingCount ?? 0} pending · {syncInfo?.failedCount ?? 0} failed
              </div>
            </div>

            <div
              style={{
                padding: 'var(--space-3)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                Last Successful Sync
              </div>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginTop: 6 }}>
                {syncInfo?.lastSuccessfulSync
                  ? formatDisplayDate(syncInfo.lastSuccessfulSync.slice(0, 10))
                  : 'Never'}
              </div>
            </div>
          </div>

          {syncInfo?.configured ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {syncInfo.userEmail ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 'var(--space-3)',
                  }}
                >
                  <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                    Signed in as <strong>{syncInfo.userEmail}</strong>
                  </span>
                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <Button variant="primary" size="sm" onClick={handleSyncNow} loading={syncing}>
                      Sync Now
                    </Button>
                    <Button variant="ghost" size="sm" onClick={handleSignOut}>
                      Sign Out
                    </Button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Button
                      size="sm"
                      variant={authMode === 'signin' ? 'primary' : 'secondary'}
                      onClick={() => setAuthMode('signin')}
                    >
                      Sign In
                    </Button>
                    <Button
                      size="sm"
                      variant={authMode === 'signup' ? 'primary' : 'secondary'}
                      onClick={() => setAuthMode('signup')}
                    >
                      Create Account
                    </Button>
                    <Button
                      size="sm"
                      variant={authMode === 'reset' ? 'primary' : 'secondary'}
                      onClick={() => setAuthMode('reset')}
                    >
                      Reset Password
                    </Button>
                  </div>
                  <form
                    onSubmit={handleAuthSubmit}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                      gap: 'var(--space-3)',
                      alignItems: 'end',
                    }}
                  >
                    <Input
                      label="Account Email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                    {authMode !== 'reset' ? (
                      <Input
                        label="Password"
                        type="password"
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                    ) : null}
                    <Button type="submit" variant="primary" loading={authLoading}>
                      {authMode === 'signup'
                        ? 'Create Account'
                        : authMode === 'reset'
                          ? 'Send Reset Link'
                          : 'Sign In for Cloud Sync'}
                    </Button>
                  </form>
                </div>
              )}
            </div>
          ) : (
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
              Running in local-first mode. Set <code>VITE_SUPABASE_URL</code> and{' '}
              <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env</code> to enable cloud sync.
            </p>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Backup & Export"
            subtitle="Export all personal records, metadata, and original media as a recoverable archive."
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
            <Button variant="primary" onClick={handleExport} loading={exporting}>
              <Download size={16} />
              Export Full Backup (.json)
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => void handleRestoreFile(e.target.files?.[0])}
            />
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              loading={restoring}
            >
              <Upload size={16} />
              Restore From Backup
            </Button>
          </div>
        </Card>

        <RecycleBinSection onChanged={() => void refreshDiagnostics()} />
      </div>
    </>
  );
}
