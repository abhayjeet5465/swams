import { Router } from 'express';
import Alert from '../models/Alert.js';
import Zone from '../models/Zone.js';
import { setPumpState, setValveState, emergencyStopState, getState } from '../simulator/sensorSimulator.js';
import { emitEvent } from '../realtime/io.js';

const router = Router();

const ZONE_MODES = ['auto', 'on', 'off'];

async function logAlert(type, title, message) {
  try {
    const alert = await Alert.create({ type, title, message });
    emitEvent('alert', alert);
  } catch {
    // non-fatal — control still succeeds even if logging fails
  }
}

// POST /api/control/pump  { on: boolean }
router.post('/pump', async (req, res) => {
  const { on } = req.body;
  if (typeof on !== 'boolean') return res.status(400).json({ error: '"on" must be a boolean' });

  setPumpState(on);
  await logAlert('success', on ? 'Watering started' : 'Watering completed', on ? 'Pump switched on.' : 'Pump switched off.');
  res.json({ ok: true, state: getState() });
});

// POST /api/control/valve  { open: boolean }
router.post('/valve', async (req, res) => {
  const { open } = req.body;
  if (typeof open !== 'boolean') return res.status(400).json({ error: '"open" must be a boolean' });

  setValveState(open);
  res.json({ ok: true, state: getState() });
});

// GET /api/control/zones
// Polled by the ESP32 every few seconds to learn each zone's desired mode.
// Deliberately minimal — the device parses this on a microcontroller, and
// polling (rather than the server calling the device) is what lets control
// work while the device sits behind NAT on a phone hotspot or mobile data.
router.get('/zones', async (req, res) => {
  try {
    const zones = await Zone.find().sort({ name: 1 }).select('name mode').lean();
    res.json(zones.map((z) => ({ name: z.name, mode: z.mode || 'auto' })));
  } catch {
    // No DB — every zone falls back to autonomous local control, which is
    // the safe default: the device keeps irrigating on its own thresholds.
    res.json(['Zone 1', 'Zone 2', 'Zone 3'].map((name) => ({ name, mode: 'auto' })));
  }
});

// POST /api/control/zone  { zone: "Zone 1", mode: "auto"|"on"|"off" }
// Set from the web/mobile Control page, or pushed up by the ESP32 itself
// when someone changes a mode on its onboard dashboard (so the two don't
// fight — whoever acted last wins, and both converge on the next poll).
router.post('/zone', async (req, res) => {
  const { zone, mode } = req.body || {};
  if (!zone || typeof zone !== 'string') {
    return res.status(400).json({ error: '"zone" is required' });
  }
  if (!ZONE_MODES.includes(mode)) {
    return res.status(400).json({ error: `"mode" must be one of: ${ZONE_MODES.join(', ')}` });
  }

  try {
    const doc = await Zone.findOneAndUpdate({ name: zone }, { mode }, { new: true }).lean();
    if (!doc) return res.status(404).json({ error: `No zone named "${zone}"` });

    emitEvent('zoneMode', { zone: doc.name, mode: doc.mode });
    res.json({ ok: true, zone: doc.name, mode: doc.mode });
  } catch {
    res.status(500).json({ error: 'Could not update that zone — is MongoDB connected?' });
  }
});

// POST /api/control/emergency-stop
router.post('/emergency-stop', async (req, res) => {
  emergencyStopState();

  // Also force every zone off — on real multi-zone hardware there is no
  // single pump to stop, so "emergency stop" has to mean "all relays off".
  try {
    await Zone.updateMany({}, { mode: 'off' });
    const zones = await Zone.find().select('name mode').lean();
    zones.forEach((z) => emitEvent('zoneMode', { zone: z.name, mode: z.mode }));
  } catch {
    // No DB — the simulator stop above still applied.
  }

  await logAlert('danger', 'Emergency stop', 'All zones were forced off manually.');
  res.json({ ok: true, state: getState() });
});

export default router;
