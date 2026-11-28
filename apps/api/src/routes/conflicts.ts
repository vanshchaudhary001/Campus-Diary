import { Router } from 'express';
import { EventService } from '../services/eventService.js';
import { TaskService } from '../services/taskService.js';
import { ConflictService } from '../services/conflictService.js';

export const conflictRouter = Router();
const eventService = new EventService();
const taskService = new TaskService();
const conflictService = new ConflictService();
const getProfileId = (req: any) => req.profileId || req.user?.profileId || 'student-default-profile';

conflictRouter.get('/', (req, res) => {
  const profileId = getProfileId(req);
  const events = eventService.getAll(profileId);
  const tasks = taskService.getAll(profileId);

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
