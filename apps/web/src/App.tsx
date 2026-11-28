import React, { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { DashboardView } from './components/DashboardView';
import { NoticeInboxView } from './components/NoticeInboxView';
import { TasksView } from './components/TasksView';
import { CalendarView } from './components/CalendarView';
import { PlannerView } from './components/PlannerView';
import { CopilotView } from './components/CopilotView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { AddTaskModal } from './components/AddTaskModal';
import { NotificationsModal } from './components/NotificationsModal';
import { FocusTimerModal } from './components/FocusTimerModal';
import { CommandPalette } from './components/CommandPalette';
import { AuthModal } from './components/AuthModal';
import { LandingPage } from './components/LandingPage';
import { Dialog } from './components/Dialog';
import { api, ApiError } from './api';
import { DashboardMetrics, Task, Event, Conflict } from '@campuspilot/shared';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

type Toast = { kind: 'success' | 'error'; message: string } | null;

const TAB_TITLES: Record<string, string> = {
  landing: 'Welcome',
  notFound: 'Page not found',
  dashboard: 'Today',
  tasks: 'Tasks & deadlines',
  inbox: 'Notice inbox',
  calendar: 'Week calendar',
  planner: 'Smart planner',
  copilot: 'Copilot',
  analytics: 'Analytics',
  settings: 'Settings',
};

const PATH_TABS: Record<string, string> = {
  '/': 'landing',
  '/app/today': 'dashboard',
  '/app/inbox': 'inbox',
  '/app/tasks': 'tasks',
  '/app/calendar': 'calendar',
  '/app/planner': 'planner',
  '/app/copilot': 'copilot',
  '/app/insights': 'analytics',
  '/app/settings/profile': 'settings',
  '/app/settings/preferences': 'settings',
  '/app/settings/notifications': 'settings',
  '/app/settings/security': 'settings',
  '/app/settings/privacy': 'settings',
  '/login': 'landing',
  '/register': 'landing',
  '/forgot-password': 'landing',
  '/reset-password': 'landing',
};

const TAB_PATHS: Record<string, string> = {
  landing: '/',
  dashboard: '/app/today',
  inbox: '/app/inbox',
  tasks: '/app/tasks',
  calendar: '/app/calendar',
  planner: '/app/planner',
  copilot: '/app/copilot',
  analytics: '/app/insights',
  settings: '/app/settings/profile',
};

/** Reads the active tab from ?tab= or #/tab, so links and refresh both work. */
function tabFromLocation(): string {
  const fromQuery = new URLSearchParams(window.location.search).get('tab');
  if (fromQuery && TAB_TITLES[fromQuery]) return fromQuery;
  const fromHash = window.location.hash.replace(/^#\/?/, '');
  if (fromHash && TAB_TITLES[fromHash]) return fromHash;
  return PATH_TABS[window.location.pathname] ?? 'notFound';
}

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [currentTab, setCurrentTab] = useState(tabFromLocation);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isFocusOpen, setIsFocusOpen] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [resetToken, setResetToken] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [preferences, setPreferences] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast>(null);

  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Initial authentication check
  useEffect(() => {
    api
      .getMe()
      .then((res) => {
        if (res?.user) {
          setCurrentUser(res.user);
        } else {
          tryAutoDemo();
        }
      })
      .catch(() => {
        tryAutoDemo();
      })
      .finally(() => {
        setAuthChecked(true);
      });

    async function tryAutoDemo() {
      const isAppRoute =
        window.location.pathname.startsWith('/app') ||
        window.location.search.includes('tab=') ||
        window.location.hash.length > 2;
      if (isAppRoute) {
        try {
          const res = await api.loginDemo();
          if (res?.user) {
            setCurrentUser(res.user);
            return;
          }
        } catch {}
      }
      setCurrentUser(null);
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    setLoadError(null);
    try {
      const [m, t, e, c, h, p, n] = await Promise.all([
        api.getDashboard(),
        api.getTasks(),
        api.getEvents(),
        api.getConflicts(),
        api.getHealth(),
        api.getPreferences().catch(() => null),
        api.getNotifications().catch(() => []),
      ]);
      setMetrics(m);
      setTasks(t);
      setEvents(e);
      setConflicts(c.conflicts ?? []);
      setHealth(h);
      setPreferences(p);
      setNotifications(Array.isArray(n) ? n : []);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not load your Campus Diary data.';
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authChecked) return;
    if (currentUser) {
      if (currentTab === 'landing') {
        setCurrentTab('dashboard');
        window.history.replaceState(null, '', TAB_PATHS.dashboard);
      }
      refreshAllData();
    } else {
      setLoading(false);
      setLoadError(null);
      if (currentTab !== 'landing') {
        setCurrentTab('landing');
        window.history.replaceState(null, '', '/');
      }
      const authPath = window.location.pathname;
      const authMode =
        authPath === '/register' ? 'register'
          : authPath === '/forgot-password' ? 'forgot'
            : authPath === '/reset-password' ? 'reset'
              : authPath === '/login' ? 'login'
                : null;
      if (authMode) {
        setAuthModalMode(authMode);
        setResetToken(new URLSearchParams(window.location.search).get('token') ?? '');
        setIsAuthModalOpen(true);
      }
    }
  }, [authChecked, refreshAllData]);

  // Keep the active tab in the URL hash so refresh, back/forward and shared links land on the same page.
  useEffect(() => {
    const syncFromLocation = () => setCurrentTab(tabFromLocation());
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navigate = useCallback((tab: string) => {
    setCurrentTab(tab);
    const path = TAB_PATHS[tab];
    if (path && window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
  }, []);

  const handleAddTask = async (taskData: any) => {
    await api.createTask(taskData);
    await refreshAllData();
    showToast('success', 'Task added.');
  };

  const handleResetDemo = async () => {
    setIsResetOpen(false);
    try {
      await api.resetDemo();
      await refreshAllData();
      showToast('success', 'Demo data restored to its original sample state.');
    } catch (err) {
      showToast('error', err instanceof ApiError ? err.message : 'Reset failed.');
    }
  };

  const handleDemoSignIn = async () => {
    try {
      const res = await api.loginDemo();
      setCurrentUser(res.user);
      await refreshAllData();
      navigate('dashboard');
      showToast('success', 'Signed in as Demo Student (Aarav Sharma).');
    } catch (err: any) {
      showToast('error', err instanceof ApiError ? err.message : 'Could not launch demo.');
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
      setCurrentUser(null);
      navigate('landing');
      showToast('success', 'Signed out successfully.');
    } catch {
      setCurrentUser(null);
      navigate('landing');
    }
  };

  const handleExportIcs = () => {
    window.open(api.getIcsExportUrl(), '_blank');
    showToast('success', 'Exporting schedule to .ICS calendar format.');
  };

  const activeTaskCount = tasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled').length;

  // If user is unauthenticated and on landing page or requested landing
  if (authChecked && !currentUser && (currentTab === 'landing' || window.location.hash === '#/landing' || window.location.pathname === '/landing')) {
    return (
      <>
        <LandingPage
          onOpenDemo={handleDemoSignIn}
          onOpenLogin={() => {
            setAuthModalMode('login');
            setIsAuthModalOpen(true);
          }}
          onOpenRegister={() => {
            setAuthModalMode('register');
            setIsAuthModalOpen(true);
          }}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          initialMode={authModalMode}
          resetToken={resetToken}
          onClose={() => setIsAuthModalOpen(false)}
          onSuccess={(user) => {
            setCurrentUser(user);
            refreshAllData();
            navigate('dashboard');
            showToast('success', `Welcome back, ${user.displayName}!`);
          }}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-offwhite text-ink-900 font-sans lg:flex">
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={navigate}
        onResetDemo={() => setIsResetOpen(true)}
        showReset={currentUser?.email === 'demo@campus.edu'}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <TopHeader
          displayName={currentUser?.displayName || preferences?.displayName || 'Student'}
          userEmail={currentUser?.email}
          userRole={currentUser?.role}
          onQuickAdd={() => setIsAddModalOpen(true)}
          onScanNotice={() => navigate('inbox')}
          onOpenNav={() => setMobileNavOpen(true)}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onOpenFocus={() => setIsFocusOpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onLogout={handleLogout}
          onOpenSettings={() => navigate('settings')}
          notificationCount={notifications.length}
          hasActiveTasks={activeTaskCount > 0}
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`mx-4 sm:mx-6 mt-4 flex items-start gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
              toast.kind === 'success'
                ? 'bg-teal-50 border-teal-200 text-teal-700'
                : 'bg-ruby-100 border-ruby-200 text-ruby-700'
            }`}
          >
            {toast.kind === 'success' ? (
              <CheckCircle2 size={15} aria-hidden="true" className="mt-px shrink-0" />
            ) : (
              <AlertCircle size={15} aria-hidden="true" className="mt-px shrink-0" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
              className="opacity-70 hover:opacity-100"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}

        <main className="flex-1 min-w-0">
          {loadError && (
            <div className="m-4 sm:m-6 rounded-md border border-ruby-200 bg-ruby-100 p-4">
              <div className="flex items-start gap-2">
                <AlertCircle size={18} className="text-ruby-600 mt-px shrink-0" aria-hidden="true" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-ruby-700">Could not load your data</p>
                  <p className="text-xs text-ruby-600 mt-1">{loadError}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLoading(true);
                        refreshAllData();
                      }}
                      className="px-3 py-1.5 rounded-md bg-ruby-600 text-white text-xs font-semibold hover:bg-ruby-700"
                    >
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={handleDemoSignIn}
                      className="px-3 py-1.5 rounded-md bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
                    >
                      Launch Demo Sandbox
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!loadError && loading && (
            <div className="p-6 space-y-4" aria-busy="true" aria-live="polite">
              <span className="sr-only">Loading your campus data</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-28 rounded-xl bg-ink-100/70 animate-pulse" />
                ))}
              </div>
              <div className="h-64 rounded-xl bg-ink-100/70 animate-pulse" />
            </div>
          )}

          {!loadError && !loading && (
            <>
              {currentTab === 'notFound' && (
                <section className="m-6 max-w-2xl rounded-xl border border-ink-200 bg-paper p-6">
                  <h1 className="text-xl font-bold text-ink-900">Page not found</h1>
                  <p className="mt-2 text-sm text-ink-600">That Campus Diary page does not exist.</p>
                  <button
                    type="button"
                    onClick={() => navigate('dashboard')}
                    className="mt-4 rounded-md bg-ink-900 px-4 py-2 text-sm font-semibold text-white hover:bg-ink-800"
                  >
                    Go to Today
                  </button>
                </section>
              )}
              {currentTab === 'landing' && (
                <LandingPage
                  onOpenDemo={handleDemoSignIn}
                  onOpenLogin={() => {
                    setAuthModalMode('login');
                    setIsAuthModalOpen(true);
                  }}
                  onOpenRegister={() => {
                    setAuthModalMode('register');
                    setIsAuthModalOpen(true);
                  }}
                />
              )}

              {currentTab === 'dashboard' && (
                <DashboardView
                  metrics={metrics}
                  onNavigate={navigate}
                  onScanNotice={() => navigate('inbox')}
                />
              )}

              {currentTab === 'inbox' && (
                <NoticeInboxView
                  onConfirmedSuccess={refreshAllData}
                  onNotify={showToast}
                  onNavigate={navigate}
                  aiProvider={health?.ai?.provider ?? 'fixture'}
                  aiModel={health?.ai?.model ?? null}
                  liveConfigured={Boolean(health?.ai?.liveConfigured)}
                />
              )}

              {currentTab === 'tasks' && (
                <TasksView
                  tasks={tasks}
                  onRefresh={refreshAllData}
                  onAddTask={() => setIsAddModalOpen(true)}
                  onNotify={showToast}
                />
              )}

              {currentTab === 'calendar' && (
                <CalendarView
                  events={events}
                  tasks={tasks}
                  conflicts={conflicts}
                  onRefresh={refreshAllData}
                  onNotify={showToast}
                />
              )}

              {currentTab === 'planner' && (
                <PlannerView onPlanApplied={refreshAllData} onNotify={showToast} />
              )}

              {currentTab === 'copilot' && <CopilotView />}

              {currentTab === 'analytics' && <AnalyticsView />}

              {currentTab === 'settings' && (
                <SettingsView preferences={preferences} onSaved={refreshAllData} onNotify={showToast} />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals & Dialogs */}
      <AddTaskModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleAddTask}
      />

      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onNavigateTab={navigate}
      />

      <FocusTimerModal
        isOpen={isFocusOpen}
        onClose={() => setIsFocusOpen(false)}
        tasks={tasks}
        onSessionRecorded={refreshAllData}
        onNotify={showToast}
      />

      <CommandPalette
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        tasks={tasks}
        events={events}
        onNavigateTab={navigate}
        onOpenAddTask={() => setIsAddModalOpen(true)}
        onOpenFocusTimer={() => setIsFocusOpen(true)}
        onExportIcs={handleExportIcs}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authModalMode}
        resetToken={resetToken}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(user) => {
          setCurrentUser(user);
          refreshAllData();
          navigate('dashboard');
          showToast('success', `Welcome back, ${user.displayName}!`);
        }}
      />

      <Dialog
        open={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        title="Reset demo data?"
        description="This deletes the local demo profile's tasks, events, notices and plans, then re-seeds the original sample data."
      >
        <div className="p-6 space-y-4">
          <p className="text-xs text-ink-600 leading-relaxed">
            Anything you added during a demo will be removed. This only affects the local demo
            profile in <code className="font-mono text-[11px]">data/campuspilot.db</code> — it cannot
            be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsResetOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-100 rounded-md"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="px-4 py-2 text-xs font-semibold bg-ruby-600 text-white hover:bg-ruby-700 rounded-md"
            >
              Reset demo data
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

export default App;
