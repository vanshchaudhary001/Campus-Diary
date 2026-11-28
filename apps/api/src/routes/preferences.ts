import { Router } from 'express';
import { getDatabase } from '../db/connection.js';

export const preferencesRouter = Router();
const db = getDatabase();
const getProfileId = (req: any) => req.profileId || req.user?.profileId || 'student-default-profile';

preferencesRouter.get('/', (req, res) => {
  const profileId = getProfileId(req);
  const profile = db.prepare('SELECT * FROM profiles WHERE id = ?').get(profileId) as any;
  if (!profile) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Profile not found' } });
  }

  res.json({
    data: {
      ...profile,
      availability: JSON.parse(profile.availabilityJson || '[]'),
    },
  });
});

preferencesRouter.patch('/', (req, res) => {
  const { displayName, timezone, availability, minChunkMinutes, maxChunkMinutes, breakMinutes, maxDailyFocusedMinutes } = req.body;

  const profileId = getProfileId(req);
  const current = db.prepare('SELECT * FROM profiles WHERE id = ?').get(profileId) as any;
  if (!current) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Profile not found' } });
  }

  const updatedName = displayName || current.displayName;
  const updatedTz = timezone || current.timezone;
  const updatedAvail = availability ? JSON.stringify(availability) : current.availabilityJson;
  const updatedMin = minChunkMinutes || current.minChunkMinutes;
  const updatedMax = maxChunkMinutes || current.maxChunkMinutes;
  const updatedBreak = breakMinutes || current.breakMinutes;
  const updatedDaily = maxDailyFocusedMinutes || current.maxDailyFocusedMinutes;

  db.prepare(`
    UPDATE profiles SET
      displayName = ?, timezone = ?, availabilityJson = ?, minChunkMinutes = ?,
      maxChunkMinutes = ?, breakMinutes = ?, maxDailyFocusedMinutes = ?, updatedAt = ?
    WHERE id = ?
  `).run(
    updatedName,
    updatedTz,
    updatedAvail,
    updatedMin,
    updatedMax,
    updatedBreak,
    updatedDaily,
    new Date().toISOString(),
    profileId
  );

  res.json({ data: { success: true, message: 'Preferences updated successfully' } });
});
