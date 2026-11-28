import { Router } from 'express';
import { DashboardService } from '../services/dashboardService.js';

export const dashboardRouter = Router();
const dashboardService = new DashboardService();
const getProfileId = (req: any) => req.profileId || req.user?.profileId || 'student-default-profile';

dashboardRouter.get('/', (req, res) => {
  try {
    const metrics = dashboardService.getMetrics(getProfileId(req));
    res.json({ data: metrics });
  } catch (err: any) {
    res.status(500).json({ error: { code: 'DASHBOARD_ERROR', message: err.message } });
  }
});
