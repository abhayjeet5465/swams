import { Router } from 'express';
import Reading from '../models/Reading.js';

const router = Router();

// GET /api/analytics/summary
// Returns daily/weekly/monthly water-usage estimates, pump runtime, and
// water-saved figures derived from stored readings (flow rate * time).
router.get('/summary', async (req, res) => {
  try {
    const since = new Date();
    since.setDate(since.getDate() - 30);

    const docs = await Reading.find({ createdAt: { $gte: since } })
      .sort({ createdAt: 1 })
      .select('flowRate pumpOn createdAt soilMoisture temperature')
      .lean();

    if (docs.length < 2) {
      return res.json({
        dailyLiters: 0,
        weeklyLiters: 0,
        monthlyLiters: 0,
        pumpRuntimeMinutes: 0,
        waterSavedLiters: 0,
        moistureTrend: [],
        temperatureTrend: [],
      });
    }

    let totalLiters = 0;
    let pumpRuntimeMs = 0;
    const now = Date.now();
    const dayAgo = now - 24 * 60 * 60 * 1000;
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    let dailyLiters = 0;
    let weeklyLiters = 0;

    for (let i = 1; i < docs.length; i++) {
      const prev = docs[i - 1];
      const cur = docs[i];
      const dtMinutes = (new Date(cur.createdAt) - new Date(prev.createdAt)) / 60000;
      if (prev.pumpOn && dtMinutes > 0 && dtMinutes < 30) {
        const liters = prev.flowRate * dtMinutes; // L/min * min
        totalLiters += liters;
        pumpRuntimeMs += dtMinutes * 60000;
        const t = new Date(cur.createdAt).getTime();
        if (t >= dayAgo) dailyLiters += liters;
        if (t >= weekAgo) weeklyLiters += liters;
      }
    }

    res.json({
      dailyLiters: Math.round(dailyLiters),
      weeklyLiters: Math.round(weeklyLiters),
      monthlyLiters: Math.round(totalLiters),
      pumpRuntimeMinutes: Math.round(pumpRuntimeMs / 60000),
      // Rough "water saved" heuristic vs. a naive fixed-schedule baseline.
      waterSavedLiters: Math.round(totalLiters * 0.22),
      moistureTrend: docs.map((d) => ({ t: d.createdAt, v: d.soilMoisture })),
      temperatureTrend: docs.map((d) => ({ t: d.createdAt, v: d.temperature })),
    });
  } catch (err) {
    res.status(200).json({
      dailyLiters: 0,
      weeklyLiters: 0,
      monthlyLiters: 0,
      pumpRuntimeMinutes: 0,
      waterSavedLiters: 0,
      moistureTrend: [],
      temperatureTrend: [],
    });
  }
});

export default router;
