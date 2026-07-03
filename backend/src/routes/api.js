import { Router } from 'express';
import { getStations, findTrains, colorForDiff } from '../services/scheduleService.js';

export const router = Router();

router.get('/stations', (req, res) => {
  res.json(getStations(req.query.q));
});

router.get('/trains', (req, res) => {
  const { from, to, targetTime, mode, radiusKm } = req.query;
  try {
    const trains = findTrains({
      fromCode: from,
      toCode: to,
      targetTime,
      mode,
      radiusKm: radiusKm ? Number(radiusKm) : 0,
    });
    const withColor = trains.map((t) => ({ ...t, color: colorForDiff(t.diffMinutes) }));
    res.json(withColor);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
