import React, { useState } from 'react';
import { TaskCategory, PriorityLevel } from '@campuspilot/shared';
import { Dialog } from './Dialog';
import { api, ApiError } from '../api';
import { AlertCircle } from 'lucide-react';

interface AddTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (task: any) => Promise<void>;
}

const FIELD_CLASS =
  'w-full px-3 py-2 border border-ink-200 rounded-md text-sm focus:border-teal-500 focus:outline-none';

/**
 * Hooks run unconditionally here: the early `return null` lives inside <Dialog>,
 * so opening the modal cannot change the hook count (a real crash in the previous
 * version of this file).
 */
export const AddTaskModal: React.FC<AddTaskModalProps> = ({ isOpen, onClose, onSubmit }) => {
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState('');
  const [category, setCategory] = useState<TaskCategory>('assignment');
  const [priority, setPriority] = useState<PriorityLevel>('normal');
  const [estimatedMinutes, setEstimatedMinutes] = useState(60);
  const [dueLocalDate, setDueLocalDate] = useState('');
  const [dueTime, setDueTime] = useState('18:00');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Array<{ field: string; message: string }>>([]);

  const reset = () => {
    setTitle('');
    setCourse('');
    setCategory('assignment');
    setPriority('normal');
    setEstimatedMinutes(60);
    setDueLocalDate('');
    setDueTime('18:00');
    setDescription('');
    setError(null);
    setFieldErrors([]);
  };

  const handleClose = () => {
    if (loading) return;
    reset();
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldErrors([]);

    if (!title.trim()) {
      setFieldErrors([{ field: 'title', message: 'A title is required.' }]);
      return;
    }
    if (!Number.isFinite(estimatedMinutes) || estimatedMinutes < 1 || estimatedMinutes > 10080) {
      setFieldErrors([
        { field: 'estimatedMinutes', message: 'Estimate must be between 1 and 10080 minutes.' },
      ]);
      return;
    }

    setLoading(true);
    try {
      // Build the due instant in the app's timezone semantics via the browser's
      // local offset only if a date was chosen; otherwise the task stays undated.
      let dueAt: string | null = null;
      if (dueLocalDate) {
        dueAt = new Date(`${dueLocalDate}T${dueTime || '18:00'}:00`).toISOString();
      }

      await onSubmit({
        title: title.trim(),
        courseOrOrganization: course.trim() || null,
        category,
        priority,
        estimatedMinutes: Number(estimatedMinutes),
        dueLocalDate: dueLocalDate || null,
        dueAt,
        duePrecision: dueAt ? 'datetime' : 'unknown',
        description: description.trim() || null,
      });

      reset();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors ?? []);
      } else {
        setError('Could not save the task. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const errorFor = (field: string) => fieldErrors.find((f) => f.field === field)?.message;

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      title="Add a task"
      description="Only the title and an effort estimate are required."
    >
      <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-ruby-200 bg-ruby-100 px-3 py-2 text-xs text-ruby-700"
          >
            <AlertCircle size={15} className="mt-px shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label htmlFor="task-title" className="block text-xs font-semibold text-ink-700 mb-1">
            Title <span aria-hidden="true">*</span>
          </label>
          <input
            id="task-title"
            data-autofocus
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Computer Networks socket assignment"
            aria-invalid={Boolean(errorFor('title'))}
            aria-describedby={errorFor('title') ? 'task-title-error' : undefined}
            className={FIELD_CLASS}
          />
          {errorFor('title') && (
            <p id="task-title-error" className="text-[11px] text-ruby-600 mt-1">
              {errorFor('title')}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="task-course" className="block text-xs font-semibold text-ink-700 mb-1">
              Course / organisation
            </label>
            <input
              id="task-course"
              type="text"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder="e.g. CS201"
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="task-category" className="block text-xs font-semibold text-ink-700 mb-1">
              Category
            </label>
            <select
              id="task-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
              className={FIELD_CLASS}
            >
              <option value="assignment">Assignment</option>
              <option value="exam_prep">Exam prep</option>
              <option value="project">Project</option>
              <option value="club">Club activity</option>
              <option value="personal">Personal</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="task-priority" className="block text-xs font-semibold text-ink-700 mb-1">
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              className={FIELD_CLASS}
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div>
            <label htmlFor="task-estimate" className="block text-xs font-semibold text-ink-700 mb-1">
              Effort estimate (minutes)
            </label>
            <input
              id="task-estimate"
              type="number"
              min={1}
              max={10080}
              step={15}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              aria-invalid={Boolean(errorFor('estimatedMinutes'))}
              aria-describedby={errorFor('estimatedMinutes') ? 'task-estimate-error' : undefined}
              className={FIELD_CLASS}
            />
            {errorFor('estimatedMinutes') && (
              <p id="task-estimate-error" className="text-[11px] text-ruby-600 mt-1">
                {errorFor('estimatedMinutes')}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="task-due-date" className="block text-xs font-semibold text-ink-700 mb-1">
              Due date <span className="font-normal text-ink-500">(optional)</span>
            </label>
            <input
              id="task-due-date"
              type="date"
              value={dueLocalDate}
              onChange={(e) => setDueLocalDate(e.target.value)}
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="task-due-time" className="block text-xs font-semibold text-ink-700 mb-1">
              Due time
            </label>
            <input
              id="task-due-time"
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              disabled={!dueLocalDate}
              className={`${FIELD_CLASS} disabled:opacity-50`}
            />
          </div>
        </div>
        <p className="text-[11px] text-ink-500 -mt-1">
          Leave the date empty if the notice never stated one — it will be saved as an undated task
          rather than given a made-up deadline.
        </p>

        <div>
          <label htmlFor="task-description" className="block text-xs font-semibold text-ink-700 mb-1">
            Notes
          </label>
          <textarea
            id="task-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Requirements, links, submission portal…"
            className={FIELD_CLASS}
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-ink-100">
          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-100 rounded-md disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold bg-teal-600 text-white hover:bg-teal-700 rounded-md disabled:opacity-50"
          >
            {loading ? 'Saving…' : 'Add task'}
          </button>
        </div>
      </form>
    </Dialog>
  );
};
