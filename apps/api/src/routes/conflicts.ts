import { Router } from 'express';
import { EventService } from '../services/eventService.js';
import { TaskService } from '../services/taskService.js';
import { ConflictService } from '../services/conflictService.js';

export const conflictRouter = Router();
const eventService = new EventService();
const taskService = new TaskService();
const conflictService = new ConflictService();
const DEFAULT_PROFILE = 'student-default-profile';

conflictRouter.get('/', (req, res) => {
  const events = eventService.getAll(DEFAULT_PROFILE);
  const tasks = taskService.getAll(DEFAULT_PROFILE);

  const eventConflicts = conflictService.detectEventConflicts(events);
  const deadlineConflicts = conflictService.detectTaskDeadlines(tasks);

  res.json({
    data: {
      conflicts: [...eventConflicts, ...deadlineConflicts],
      eventConflictsCount: eventConflicts.length,
      deadlineConflictsCount: deadlineConflicts.length,
      totalConflicts: eventConflicts.length + deadlineConflicts.length,
    },
  });
});
