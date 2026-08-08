import { Router } from 'express';
import CustomPlant from '../models/CustomPlant.js';
import { getAllPlants } from '../services/plantResolver.js';

const router = Router();

// GET /api/plants — built-in catalog + your custom plants
router.get('/', async (req, res) => {
  res.json(await getAllPlants());
});

router.post('/', async (req, res) => {
  const {
    name,
    waterNeed,
    idealMoistureMin,
    idealMoistureMax,
    idealTempMin,
    idealTempMax,
    soilCompatible,
    soilType,
    icon,
    description,
    wateringTips,
  } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: '"name" is required' });
  }
  if (!['low', 'moderate', 'high'].includes(waterNeed)) {
    return res.status(400).json({ error: '"waterNeed" must be low, moderate, or high' });
  }
  if (typeof idealMoistureMin !== 'number' || typeof idealMoistureMax !== 'number') {
    return res.status(400).json({ error: '"idealMoistureMin" and "idealMoistureMax" must be numbers' });
  }
  if (idealMoistureMin < 0 || idealMoistureMax > 100 || idealMoistureMin >= idealMoistureMax) {
    return res.status(400).json({ error: 'Moisture range must be within 0-100, with min less than max' });
  }

  try {
    const doc = await CustomPlant.create({
      name: name.trim(),
      waterNeed,
      idealMoistureMin,
      idealMoistureMax,
      idealTempMin: idealTempMin ?? 18,
      idealTempMax: idealTempMax ?? 35,
      soilCompatible: soilCompatible || '',
      soilType: soilType || 'Loamy',
      icon: icon || '🌱',
      description: description || '',
      wateringTips: wateringTips || '',
    });
    res.status(201).json({
      id: doc._id.toString(),
      name: doc.name,
      category: 'custom',
      waterNeed: doc.waterNeed,
      idealMoistureMin: doc.idealMoistureMin,
      idealMoistureMax: doc.idealMoistureMax,
      idealTempMin: doc.idealTempMin,
      idealTempMax: doc.idealTempMax,
      soilCompatible: doc.soilCompatible,
      soilType: doc.soilType,
      icon: doc.icon,
      description: doc.description,
      wateringTips: doc.wateringTips,
      custom: true,
    });
  } catch (err) {
    res.status(500).json({ error: 'Could not save that plant — is MongoDB connected?' });
  }
});

// DELETE /api/plants/:id — only removes custom plants; built-in catalog
// entries use non-ObjectId string ids so this naturally can't touch them.
router.delete('/:id', async (req, res) => {
  try {
    const doc = await CustomPlant.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Custom plant not found' });
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Invalid plant id' });
  }
});

export default router;
