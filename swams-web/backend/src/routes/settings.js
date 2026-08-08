import { Router } from 'express';
import Settings from '../models/Settings.js';

const router = Router();

// GET /api/settings
router.get('/', async (req, res) => {
  try {
    let doc = await Settings.findOne({ key: 'default' });
    if (!doc) doc = await Settings.create({ key: 'default' });
    res.json(doc);
  } catch (err) {
    // No DB connection — return sane defaults so the Settings page still works.
    res.json({
      key: 'default',
      darkMode: false,
      units: 'metric',
      moistureThreshold: 35,
      notifications: {
        soilDry: true,
        wateringStart: true,
        wateringComplete: true,
        rainDetected: true,
        tankEmpty: true,
        pumpFault: true,
        leakDetected: true,
        wifiDisconnect: false,
        highTemperature: true,
      },
      holidayMode: false,
      rainDelay: true,
      _fallback: true,
    });
  }
});

// PUT /api/settings
router.put('/', async (req, res) => {
  try {
    const doc = await Settings.findOneAndUpdate({ key: 'default' }, req.body, {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: 'Could not save settings — is MongoDB connected?' });
  }
});

export default router;
