import { Router } from 'express';
import { CopilotService } from '../services/copilotService.js';

export const copilotRouter = Router();
const copilotService = new CopilotService();
const getProfileId = (req: any) => req.profileId || req.user?.profileId || 'student-default-profile';

copilotRouter.post('/query', async (req, res) => {
  const query = req.body.query;
  if (!query || typeof query !== 'string') {
    return res.status(400).json({ error: { code: 'INVALID_QUERY', message: 'Query is required' } });
  }

  try {
    const result = await copilotService.answerQuery(getProfileId(req), query);
    res.json({ data: result });
  } catch (err: any) {
    res.status(500).json({ error: { code: 'COPILOT_ERROR', message: err.message } });
  }
});
