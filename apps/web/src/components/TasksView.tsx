import React, { useMemo, useState } from 'react';
import { Task } from '@campuspilot/shared';
import { CheckCircle2, Circle, Trash2, Clock, Plus, AlertCircle, Search } from 'lucide-react';
import { api, ApiError } from '../api';
import { describeDue, remainingMinutes } from '../lib/datetime';

interface TasksViewProps {
  tasks: Task[];
  onRefresh: () => void;
  onAddTask: () => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  assignment: 'Assignment',
  exam_prep: 'Exam prep',
  project: 'Project',
  club: 'Club',
  personal: 'Personal',
  other: 'Other',
};

export const TasksView: React.FC<TasksViewProps> = ({ tasks, onRefresh, onAddTask, onNotify }) => {
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('open');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleToggle = async (task: Task) => {
    setError(null);
    setBusyId(task.id);
    try {
      await api.toggleTask(task.id);
      onRefresh();
      onNotify(
        'success',
        task.status === 'done' ? 'Task reopened.' : 'Task marked complete.'
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the task.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    setBusyId(id);
    try {
      await api.deleteTask(id);
      setPendingDeleteId(null);
      onRefresh();
      onNotify('success', 'Task deleted. Any future focus blocks for it were removed too.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete the task.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (filterCategory !== 'all' && task.category !== filterCategory) return false;
      if (filterStatus === 'open' && (task.status === 'done' || task.status === 'cancelled'))
        return false;
      if (filterStatus === 'done' && task.status !== 'done') return false;
      if (filterStatus === 'cancelled' && task.status !== 'cancelled') return false;
      if (search) {
        const haystack = `${task.title} ${task.courseOrOrganization ?? ''}`.toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [tasks, filterCategory, filterStatus, search]);

  const hasFilters = filterCategory !== 'all' || filterStatus !== 'open' || search.trim() !== '';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">My tasks</h1>
          <p className="text-sm text-ink-500 mt-1">
            Keep track of assignments and the next thing you need to do.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddTask}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-md text-xs font-bold"
        >
          <Plus size={16} aria-hidden="true" />
          <span>Add task</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-ruby-200 bg-ruby-100 px-3 py-2 text-xs text-ruby-700"
        >
          <AlertCircle size={15} className="mt-px shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-paper p-4 rounded-xl border border-ink-100 shadow-card flex flex-wrap items-end gap-3 text-xs">
        <div className="flex-1 min-w-[180px]">
          <label htmlFor="task-search" className="block font-semibold text-ink-700 mb-1">
            Search
          </label>
          <div className="relative">
            <Search
              size={14}
              aria-hidden="true"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-500"
            />
            <input
              id="task-search"
              type="search"
              placeholder="Title or course…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 border border-ink-200 rounded-md focus:border-teal-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="task-status-filter" className="block font-semibold text-ink-700 mb-1">
            Status
          </label>
          <select
            id="task-status-filter"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-1.5 border border-ink-200 rounded-md bg-paper"
          >
            <option value="open">Open</option>
            <option value="all">All</option>
            <option value="done">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div>
          <label htmlFor="task-category-filter" className="block font-semibold text-ink-700 mb-1">
            Category
          </label>
          <select
            id="task-category-filter"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-1.5 border border-ink-200 rounded-md bg-paper"
          >
            <option value="all">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 text-right text-ink-500 font-mono self-center">
          {filteredTasks.length} of {tasks.length} shown
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <div className="bg-paper p-10 text-center rounded-xl border border-ink-100 space-y-3">
          <p className="text-sm text-ink-700">
            {tasks.length === 0 ? 'No tasks yet.' : 'Nothing matches these filters.'}
          </p>
          <p className="text-xs text-ink-500">
            {tasks.length === 0
              ? 'Add a task, or scan a notice to create several at once.'
              : 'Try clearing the search or switching the status filter.'}
          </p>
          <div className="flex justify-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFilterCategory('all');
                  setFilterStatus('all');
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-md border border-ink-200 text-ink-700 hover:bg-ink-50"
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={onAddTask}
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-teal-600 text-white hover:bg-teal-700"
            >
              Add task
            </button>
          </div>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {filteredTasks.map((task) => {
            const isDone = task.status === 'done';
            const isPendingDelete = pendingDeleteId === task.id;

            return (
              <li
                key={task.id}
                className={`p-4 bg-paper rounded-xl border flex items-start sm:items-center justify-between gap-3 ${
                  isDone ? 'border-ink-100 bg-offwhite' : 'border-ink-100 shadow-card'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggle(task)}
                    disabled={busyId === task.id}
                    aria-label={isDone ? `Reopen "${task.title}"` : `Mark "${task.title}" complete`}
                    aria-pressed={isDone}
                    className="text-ink-400 hover:text-teal-600 transition-colors shrink-0 mt-0.5 disabled:opacity-50"
                  >
                    {isDone ? (
                      <CheckCircle2 size={20} className="text-teal-600" aria-hidden="true" />
                    ) : (
                      <Circle size={20} aria-hidden="true" />
                    )}
                  </button>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-semibold text-sm break-words ${
                          isDone ? 'line-through text-ink-500' : 'text-ink-900'
                        }`}
                      >
                        {task.title}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          task.priority === 'urgent'
                            ? 'bg-ruby-100 text-ruby-600'
                            : task.priority === 'high'
                              ? 'bg-gold-100 text-gold-700'
                              : 'bg-ink-100 text-ink-700'
                        }`}
                      >
                        {task.priority}
                      </span>
                      <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-lavender-100 text-lavender-600">
                        {CATEGORY_LABELS[task.category] ?? task.category}
                      </span>
                      {task.sourceNoticeId && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-100 text-teal-700">
                          from notice
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
                      {task.courseOrOrganization && (
                        <span className="font-medium text-ink-700">
                          {task.courseOrOrganization}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock size={12} aria-hidden="true" />
                        {remainingMinutes(task)} min remaining
                        {task.completedMinutes > 0 && (
                          <span className="text-ink-500">
                            ({task.completedMinutes} of {task.estimatedMinutes} done)
                          </span>
                        )}
                      </span>
                      <span
                        className={
                          task.dueAt && new Date(task.dueAt) < new Date() && !isDone
                            ? 'text-ruby-600 font-medium'
                            : 'text-ink-700'
                        }
                      >
                        {describeDue(task)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-1">
                  {isPendingDelete ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDelete(task.id)}
                        disabled={busyId === task.id}
                        className="px-2.5 py-1 text-xs font-semibold rounded-md bg-ruby-600 text-white hover:bg-ruby-700 disabled:opacity-50"
                      >
                        {busyId === task.id ? 'Deleting…' : 'Confirm delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="px-2.5 py-1 text-xs font-semibold rounded-md border border-ink-200 text-ink-700 hover:bg-ink-50"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(task.id)}
                      aria-label={`Delete "${task.title}"`}
                      className="text-ink-400 hover:text-ruby-600 p-1.5 rounded-md hover:bg-ruby-100 transition-colors"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
