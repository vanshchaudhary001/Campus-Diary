import React, { useState } from 'react';
import { Task, TaskCategory, TaskStatus } from '@campuspilot/shared';
import { CheckCircle2, Circle, Trash2, Clock, Filter, Plus } from 'lucide-react';
import { api } from '../api';

interface TasksViewProps {
  tasks: Task[];
  onRefresh: () => void;
  onAddTask: () => void;
}

export const TasksView: React.FC<TasksViewProps> = ({ tasks, onRefresh, onAddTask }) => {
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState('');

  const handleToggle = async (id: string) => {
    try {
      await api.toggleTask(id);
      onRefresh();
    } catch (err: any) {
      alert(`Toggle failed: ${err.message}`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await api.deleteTask(id);
      onRefresh();
    } catch (err: any) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    if (filterCategory !== 'all' && t.category !== filterCategory) return false;
    if (filterStatus !== 'all' && t.status !== filterStatus) return false;
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">Tasks & Academic Deadlines</h1>
          <p className="text-xs text-ink-500 mt-0.5">
            Manage your assignments, project milestones, and exam preparation
          </p>
        </div>

        <button
          onClick={onAddTask}
          className="flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold shadow-sm transition-colors"
        >
          <Plus size={16} />
          <span>Add New Task</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-ink-100 shadow-sm flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-1.5 border border-ink-100 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 w-48"
          />

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-1.5 border border-ink-100 rounded-lg bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Completed</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-1.5 border border-ink-100 rounded-lg bg-white"
          >
            <option value="all">All Categories</option>
            <option value="assignment">Assignment</option>
            <option value="exam_prep">Exam Prep</option>
            <option value="project">Project</option>
            <option value="club">Club</option>
          </select>
        </div>

        <span className="text-ink-500 font-mono">
          Showing {filteredTasks.length} of {tasks.length} tasks
        </span>
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="bg-white p-12 text-center rounded-xl border border-ink-100 text-ink-500 text-sm">
            No matching tasks found.
          </div>
        ) : (
          filteredTasks.map((t) => {
            const isDone = t.status === 'done';
            return (
              <div
                key={t.id}
                className={`p-4 bg-white rounded-xl border transition-all flex items-center justify-between gap-4 ${
                  isDone ? 'border-ink-100 bg-offwhite/40 opacity-70' : 'border-ink-100 hover:border-teal-300 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <button
                    onClick={() => handleToggle(t.id)}
                    className="text-ink-300 hover:text-teal-600 transition-colors shrink-0"
                  >
                    {isDone ? (
                      <CheckCircle2 size={20} className="text-teal-600" />
                    ) : (
                      <Circle size={20} />
                    )}
                  </button>

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold text-sm truncate ${
                          isDone ? 'line-through text-ink-500' : 'text-ink-900'
                        }`}
                      >
                        {t.title}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          t.priority === 'urgent'
                            ? 'bg-ruby-100 text-ruby-600'
                            : t.priority === 'high'
                            ? 'bg-gold-100 text-gold-600'
                            : 'bg-ink-100 text-ink-700'
                        }`}
                      >
                        {t.priority}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-ink-500">
                      {t.courseOrOrganization && (
                        <span className="font-medium text-ink-700">{t.courseOrOrganization}</span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        Est: {t.estimatedMinutes}m ({t.completedMinutes}m done)
                      </span>
                      {t.dueAt && (
                        <span className="text-teal-700 font-medium">
                          Due: {new Date(t.dueAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleDelete(t.id)}
                  className="text-ink-300 hover:text-ruby-600 p-1.5 rounded-lg hover:bg-ruby-100/40 transition-colors shrink-0"
                  title="Delete task"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
