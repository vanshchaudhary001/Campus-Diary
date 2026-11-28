import { Router } from 'express';
import { TaskService } from '../services/taskService.js';
import { CreateTaskSchema, UpdateTaskSchema } from '@campuspilot/shared';

export const taskRouter = Router();
const taskService = new TaskService();
const getProfileId = (req: any) => req.profileId || req.user?.profileId || 'student-default-profile';

taskRouter.get('/', (req, res) => {
  const status = req.query.status as any;
  const category = req.query.category as any;
  const tasks = taskService.getAll(getProfileId(req), { status, category });
  res.json({ data: tasks });
});

taskRouter.get('/:id', (req, res) => {
  const task = taskService.getById(req.params.id, getProfileId(req));
  if (!task) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } });
  res.json({ data: task });
});

taskRouter.post('/', (req, res) => {
  const parse = CreateTaskSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parse.error.message } });
  }
  const created = taskService.create(getProfileId(req), parse.data as any);
  res.status(201).json({ data: created });
});

taskRouter.patch('/:id', (req, res) => {
  const parse = UpdateTaskSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parse.error.message } });
  }
  const updated = taskService.update(req.params.id, getProfileId(req), parse.data as any);
  if (!updated) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } });
  res.json({ data: updated });
});

taskRouter.post('/:id/toggle', (req, res) => {
  const toggled = taskService.toggleComplete(req.params.id, getProfileId(req));
  if (!toggled) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } });
  res.json({ data: toggled });
});

taskRouter.delete('/:id', (req, res) => {
  const deleted = taskService.delete(req.params.id, getProfileId(req));
  if (!deleted) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } });
  res.json({ data: { success: true } });
});
