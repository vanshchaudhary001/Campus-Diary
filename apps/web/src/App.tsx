import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { DashboardView } from './components/DashboardView';
import { NoticeInboxView } from './components/NoticeInboxView';
import { TasksView } from './components/TasksView';
import { CalendarView } from './components/CalendarView';
import { PlannerView } from './components/PlannerView';
import { CopilotView } from './components/CopilotView';
import { AddTaskModal } from './components/AddTaskModal';
import { api } from './api';
import { DashboardMetrics, Task, Event, Conflict } from '@campuspilot/shared';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [health, setHealth] = useState<any>(null);

  const refreshAllData = async () => {
    try {
      const [m, t, e, c, h] = await Promise.all([
        api.getDashboard(),
        api.getTasks(),
        api.getEvents(),
        api.getConflicts(),
        api.getHealth(),
      ]);
      setMetrics(m);
      setTasks(t);
      setEvents(e);
      setConflicts(c.conflicts);
      setHealth(h);
    } catch (err: any) {
      console.error('Failed to load application data:', err);
    }
  };

  useEffect(() => {
    refreshAllData();
  }, []);

  const handleResetDemo = async () => {
    if (!confirm('Reset sample demo data back to clean Case A & Case B test state?')) return;
    try {
      await api.resetDemo();
      await refreshAllData();
      alert('Demo data successfully re-seeded!');
    } catch (err: any) {
      alert(`Reset failed: ${err.message}`);
    }
  };

  const handleAddTask = async (taskData: any) => {
    await api.createTask(taskData);
    await refreshAllData();
  };

  return (
    <div className="flex h-screen bg-offwhite text-ink-900 font-sans overflow-hidden">
      {/* Sidebar */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onResetDemo={handleResetDemo}
        aiMode={health?.ai?.provider || 'covexcode'}
      />

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <TopHeader
          onQuickAdd={() => setIsAddModalOpen(true)}
          onScanNotice={() => setCurrentTab('inbox')}
          currentTab={currentTab}
        />

        <main className="flex-1 overflow-y-auto">
          {currentTab === 'dashboard' && (
            <DashboardView
              metrics={metrics}
              onNavigate={(tab) => setCurrentTab(tab)}
              onScanNotice={() => setCurrentTab('inbox')}
            />
          )}

          {currentTab === 'inbox' && (
            <NoticeInboxView
              onConfirmedSuccess={async () => {
                await refreshAllData();
              }}
            />
          )}

          {currentTab === 'tasks' && (
            <TasksView
              tasks={tasks}
              onRefresh={refreshAllData}
              onAddTask={() => setIsAddModalOpen(true)}
            />
          )}

          {currentTab === 'calendar' && (
            <CalendarView events={events} conflicts={conflicts} />
          )}

          {currentTab === 'planner' && (
            <PlannerView onPlanApplied={refreshAllData} />
          )}

          {currentTab === 'copilot' && <CopilotView />}
        </main>
      </div>

      {/* Quick Add Task Modal */}
      <AddTaskModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleAddTask}
      />
    </div>
  );
};
export default App;
