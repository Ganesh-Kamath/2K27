import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { NAV_SECTIONS, type NavSection } from '@/app/navigation';
import { useTheme } from '@/app/providers/ThemeProvider';
import { Button, Dropdown, type DropdownItem } from '@/components/ui';
import {
  markAllNotificationsRead,
  markNotificationRead,
  refreshInAppNotifications,
} from '@/services/notificationService';
import type { NotificationRecord } from '@/types/records';
import './shell.css';

function formatHeaderDate(): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { resolvedTheme, preference, setPreference } = useTheme();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    'daily-life': true,
    fitness: true,
  });

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    void refreshInAppNotifications()
      .then(setNotifications)
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileMenuOpen]);

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isSectionActive = (section: NavSection) => {
    if (section.path === '/') {
      return location.pathname === '/';
    }
    return location.pathname.startsWith(section.path);
  };

  const isSubItemActive = (subPath: string) => {
    return `${location.pathname}${location.search}` === subPath;
  };

  const cycleTheme = () => {
    if (preference === 'dark') setPreference('light');
    else if (preference === 'light') setPreference('system');
    else setPreference('dark');
  };

  const renderNavTree = (collapsed: boolean) => (
    <nav className="sidebar__nav" aria-label="Main navigation">
      {NAV_SECTIONS.map((section) => {
        const Icon = section.icon;
        const active = isSectionActive(section);
        const hasSubs = Boolean(section.subItems && section.subItems.length > 0);
        const isExpanded = Boolean(expandedSections[section.id] || active);

        return (
          <div key={section.id} className="nav-section">
            <div className="nav-item-row">
              <Link
                to={section.path}
                className={`nav-item ${active ? 'nav-item--active' : ''}`}
                aria-current={active ? 'page' : undefined}
                title={collapsed ? section.label : undefined}
              >
                <Icon size={18} strokeWidth={active ? 2.2 : 1.75} aria-hidden="true" />
                {!collapsed ? <span className="nav-item__label">{section.label}</span> : null}
              </Link>
              {!collapsed && hasSubs ? (
                <button
                  type="button"
                  className="nav-expand-btn"
                  onClick={() => toggleSection(section.id)}
                  aria-expanded={isExpanded}
                  aria-label={`Toggle ${section.label} subsections`}
                >
                  {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
              ) : null}
            </div>

            {!collapsed && hasSubs && isExpanded ? (
              <div className="nav-sublist">
                {section.subItems!.map((sub) => {
                  const subActive = isSubItemActive(sub.path);
                  return (
                    <Link
                      key={sub.id}
                      to={sub.path}
                      className={`nav-subitem ${subActive ? 'nav-subitem--active' : ''}`}
                    >
                      {sub.label}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="shell">
      <aside className={`sidebar ${sidebarCollapsed ? 'sidebar--collapsed' : ''}`}>
        <div className="sidebar__brand">
          <Link to="/" className="sidebar__logo" aria-label="2K27 Home">
            <span className="sidebar__logo-mark">27</span>
            {!sidebarCollapsed ? <span>2K27</span> : null}
          </Link>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </Button>
        </div>

        {renderNavTree(sidebarCollapsed)}

        <div className="sidebar__footer">
          {!sidebarCollapsed ? (
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
              Personal Archive
            </span>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            onClick={cycleTheme}
            aria-label={`Theme: ${preference}. Click to switch.`}
            title={`Theme: ${preference}`}
          >
            {resolvedTheme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
          </Button>
        </div>
      </aside>

      <div className="shell__main">
        <header className="personal-header">
          <div className="personal-header__left">
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </Button>
            <span className="personal-header__date">{formatHeaderDate()}</span>
          </div>

          <div className="personal-header__right">
            {isOffline ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 'var(--text-xs)',
                  color: 'var(--status-warning)',
                  backgroundColor: 'var(--status-warning-soft)',
                  padding: '4px 8px',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                <WifiOff size={13} />
                Offline
              </span>
            ) : null}

            <Dropdown
              trigger={
                <Button variant="ghost" size="sm" aria-label="Notifications">
                  <Bell size={15} />
                  {notifications.filter((n) => !n.read).length > 0 ? (
                    <span
                      className="tabular-nums"
                      style={{
                        fontSize: '11px',
                        color: 'var(--accent-gold)',
                        fontWeight: 600,
                      }}
                    >
                      {notifications.filter((n) => !n.read).length}
                    </span>
                  ) : null}
                </Button>
              }
              items={((): DropdownItem[] => {
                const unread = notifications.filter((n) => !n.read).slice(0, 6);
                if (unread.length === 0) {
                  return [
                    {
                      id: 'none',
                      label: 'No new reminders',
                      onSelect: () => {},
                    },
                  ];
                }
                return [
                  ...unread.map((n) => ({
                    id: n.id,
                    label: `${n.title}: ${n.body}`,
                    onSelect: () => {
                      void markNotificationRead(n.id).then(() =>
                        refreshInAppNotifications().then(setNotifications)
                      );
                      if (n.actionPath) navigate(n.actionPath);
                    },
                  })),
                  {
                    id: 'mark-all',
                    label: 'Mark all as read',
                    onSelect: () => {
                      void markAllNotificationsRead().then(() =>
                        refreshInAppNotifications().then(setNotifications)
                      );
                    },
                  },
                ];
              })()}
            />

            <Button
              variant="ghost"
              size="sm"
              onClick={cycleTheme}
              aria-label={`Current theme ${preference}, switch theme`}
            >
              {resolvedTheme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
              <span style={{ textTransform: 'capitalize' }}>{preference}</span>
            </Button>
          </div>
        </header>

        <main className="shell__content">{children}</main>
      </div>

      {mobileMenuOpen ? (
        <div className="mobile-nav-overlay" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="mobile-nav-overlay__header">
            <Link to="/" className="sidebar__logo" onClick={() => setMobileMenuOpen(false)}>
              <span className="sidebar__logo-mark">27</span>
              <span>2K27</span>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
            >
              <X size={20} />
            </Button>
          </div>
          <div className="mobile-nav-overlay__body">{renderNavTree(false)}</div>
        </div>
      ) : null}
    </div>
  );
}
