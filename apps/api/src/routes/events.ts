import { Router } from 'express';
import { EventService } from '../services/eventService.js';
import { CreateEventSchema, UpdateEventSchema } from '@campuspilot/shared';

export const eventRouter = Router();
const eventService = new EventService();
const DEFAULT_PROFILE = 'student-default-profile';

eventRouter.get('/', (req, res) => {
  const from = req.query.from as string | undefined;
  const to = req.query.to as string | undefined;
  const events = eventService.getAll(DEFAULT_PROFILE, { from, to });
  res.json({ data: events });
});

eventRouter.get('/:id', (req, res) => {
  const event = eventService.getById(req.params.id, DEFAULT_PROFILE);
  if (!event) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
  res.json({ data: event });
});

eventRouter.post('/', (req, res) => {
  const parse = CreateEventSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parse.error.message } });
  }
  const created = eventService.create(DEFAULT_PROFILE, parse.data as any);
  res.status(201).json({ data: created });
});

eventRouter.patch('/:id', (req, res) => {
  const parse = UpdateEventSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parse.error.message } });
  }
  const updated = eventService.update(req.params.id, DEFAULT_PROFILE, parse.data as any);
  if (!updated) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
  res.json({ data: updated });
});

eventRouter.delete('/:id', (req, res) => {
  const deleted = eventService.delete(req.params.id, DEFAULT_PROFILE);
  if (!deleted) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
  res.json({ data: { success: true } });
});
