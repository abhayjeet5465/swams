import { Router } from 'express';
import Reading from '../models/Reading.js';
import { getState } from '../simulator/sensorSimulator.js';

const router = Router();

// GET /api/readings/latest
router.get('/latest', async (req, res) => {
  try {
    const doc = await Reading.findOne().sort({ createdAt: -1 }).lean();
    if (doc) return res.json(doc);
    // DB not connected yet / empty — fall back to in-memory simulator state
    // so the frontend still has something to render.
    return res.json({ ...getState(), createdAt: new Date().toISOString(), _fallback: true });
  } catch (err) {
    res.json({ ...getState(), createdAt: new Date().toISOString(), _fallback: true });
  }
});

// GET /api/readings/latest-by-zone
// The newest reading for each zone, in one round trip. A multi-zone rig
// interleaves all its zones into one collection, so /latest alone would
// just return whichever zone happened to POST most recently — the
// dashboards need one reading per zone to render without flickering
// between them.
router.get('/latest-by-zone', async (req, res) => {
  try {
    const docs = await Reading.aggregate([
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$zone', reading: { $first: '$$ROOT' } } },
      { $replaceRoot: { newRoot: '$reading' } },
      { $sort: { zone: 1 } },
    ]);
    if (docs.length) return res.json(docs);
    // Empty DB — fall back to the simulator's single in-memory state so the
    // dashboards still paint something.
    return res.json([{ ...getState(), createdAt: new Date().toISOString(), _fallback: true }]);
  } catch {
    return res.json([{ ...getState(), createdAt: new Date().toISOString(), _fallback: true }]);
  }
});

// GET /api/readings/history?range=day|week|month
router.get('/history', async (req, res) => {
  const range = req.query.range || 'day';
  const since = new Date();
  if (range === 'day') since.setHours(since.getHours() - 24);
  else if (range === 'week') since.setDate(since.getDate() - 7);
  else if (range === 'month') since.setDate(since.getDate() - 30);
  else since.setHours(since.getHours() - 24);

  try {
    const docs = await Reading.find({ createdAt: { $gte: since } })
      .sort({ createdAt: 1 })
      .select('soilMoisture temperature humidity flowRate tankLevel pumpOn createdAt')
      .lean();
    res.json(docs);
  } catch (err) {
    res.status(200).json([]); // empty history is a valid, renderable state
  }
});

export default router;
