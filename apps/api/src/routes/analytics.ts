import { Router } from 'express';
import { AnalyticsService } from '../services/analyticsService.js';

export const analyticsRouter = Router();
const analyticsService = new AnalyticsService();
const getProfileId = (req: any) => req.profileId || req.user?.profileId || 'student-default-profile';

analyticsRouter.get('/', (req, res) => {
  try {
    const data = analyticsService.getComprehensiveAnalytics(getProfileId(req));
    res.json({ data });
  } catch (err: any) {
    res.status(500).json({ error: { code: 'ANALYTICS_ERROR', message: err.message } });
  }
});

analyticsRouter.get('/ai-insights', async (req, res) => {
  try {
    const data = await analyticsService.getAiWorkloadForecast(getProfileId(req));
    res.json({ data });
  } catch (err: any) {
    res.status(500).json({ error: { code: 'AI_INSIGHTS_ERROR', message: err.message } });
  }
});
