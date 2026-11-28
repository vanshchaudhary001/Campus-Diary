import { Router } from 'express';
import { NotificationService } from '../services/notificationService.js';

export const notificationRouter = Router();
const notificationService = new NotificationService();
const getProfileId = (req: any) => req.profileId || req.user?.profileId || 'student-default-profile';

notificationRouter.get('/', (req, res) => {
  try {
    const notifications = notificationService.getDerivedNotifications(getProfileId(req));
    res.json({ data: notifications });
  } catch (err: any) {
    res.status(500).json({ error: { code: 'NOTIFICATION_ERROR', message: err.message } });
  }
});
