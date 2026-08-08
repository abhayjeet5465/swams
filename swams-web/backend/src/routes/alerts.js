import { Router } from 'express';
import Alert from '../models/Alert.js';

const router = Router();

// GET /api/alerts?limit=20
router.get('/', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  try {
    const docs = await Alert.find().sort({ createdAt: -1 }).limit(limit).lean();
    res.json(docs);
  } catch {
    res.json([]);
  }
});

// PATCH /api/alerts/:id/read
router.patch('/:id/read', async (req, res) => {
  try {
    const doc = await Alert.findByIdAndUpdate(req.params.id, { read: true }, { new: true });
    if (!doc) return res.status(404).json({ error: 'Alert not found' });
    res.json(doc);
  } catch {
    res.status(400).json({ error: 'Invalid alert id' });
  }
});

export default router;
