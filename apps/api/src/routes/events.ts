import { Router } from 'express';
import { EventService } from '../services/eventService.js';
import { CalendarExportService } from '../services/calendarExportService.js';
import { CreateEventSchema, UpdateEventSchema } from '@campuspilot/shared';

export const eventRouter = Router();
const eventService = new EventService();
const calendarExportService = new CalendarExportService();
const getProfileId = (req: any) => req.profileId || req.user?.profileId || 'student-default-profile';

eventRouter.get('/export.ics', (req, res) => {
  try {
    const icsContent = calendarExportService.generateIcs(getProfileId(req));
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="campus-diary-schedule.ics"');
    res.send(icsContent);
  } catch (err: any) {
    res.status(500).json({ error: { code: 'EXPORT_FAILED', message: err.message } });
  }
});

eventRouter.get('/', (req, res) => {
  const from = req.query.from as string | undefined;
  const to = req.query.to as string | undefined;
  const events = eventService.getAll(getProfileId(req), { from, to });
  res.json({ data: events });
});

eventRouter.get('/:id', (req, res) => {
  const event = eventService.getById(req.params.id, getProfileId(req));
  if (!event) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
  res.json({ data: event });
});

eventRouter.post('/', (req, res) => {
  const parse = CreateEventSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parse.error.message } });
  }
  const created = eventService.create(getProfileId(req), parse.data as any);
  res.status(201).json({ data: created });
});

eventRouter.patch('/:id', (req, res) => {
  const parse = UpdateEventSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parse.error.message } });
  }
  const updated = eventService.update(req.params.id, getProfileId(req), parse.data as any);
  if (!updated) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
  res.json({ data: updated });
});

eventRouter.delete('/:id', (req, res) => {
  const deleted = eventService.delete(req.params.id, getProfileId(req));
  if (!deleted) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
  res.json({ data: { success: true } });
});
