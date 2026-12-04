import { Router } from 'express';
import Zone from '../models/Zone.js';
import { persistAndBroadcastReading } from '../realtime/broadcast.js';
import { markRealReading } from '../simulator/sensorSimulator.js';

const router = Router();

// Current desired mode for every zone, in the same shape as
// GET /api/control/zones. Returned on every ingest so a device learns its
// control state from the response it is already waiting for, instead of
// making a second round trip. Over HTTPS that second trip costs another
// full TLS handshake, which is expensive on a microcontroller.
async function currentZoneModes() {
  try {
    const zones = await Zone.find().sort({ name: 1 }).select('name mode').lean();
    return zones.map((z) => ({ name: z.name, mode: z.mode || 'auto' }));
  } catch {
    return [];
  }
}

const REQUIRED_NUMERIC = ['soilMoisture', 'temperature', 'humidity'];

// Validates one reading and normalises it into the shape the Reading model
// expects. Returns { payload } or { error }.
function toPayload(body) {
  const missing = REQUIRED_NUMERIC.filter((k) => typeof body[k] !== 'number');
  if (missing.length) {
    return { error: `Missing/invalid numeric fields: ${missing.join(', ')}` };
  }

  return {
    payload: {
      soilMoisture: body.soilMoisture,
      temperature: body.temperature,
      humidity: body.humidity,
      rain: !!body.rain,
      // Omitted entirely if the device has no water-level sensor — the
      // Reading model defaults it to 100 ("full") rather than erroring.
      ...(typeof body.tankLevel === 'number' ? { tankLevel: body.tankLevel } : {}),
      flowRate: typeof body.flowRate === 'number' ? body.flowRate : 0,
      pumpOn: !!body.pumpOn,
      valveOpen: !!body.valveOpen,
      wifiConnected: body.wifiConnected !== false,
      systemHealth: ['good', 'warning', 'fault'].includes(body.systemHealth) ? body.systemHealth : 'good',
      zone: body.zone || 'Terrace Garden',
    },
  };
}

// POST /api/readings/ingest
// This is what the real ESP32 posts to instead of the simulator.
// See firmware/esp32_swams/esp32_swams.ino for the matching sketch.
//
// Accepts EITHER a single reading object, or an array of them:
//
//   { "soilMoisture": 42, "temperature": 29.5, "humidity": 61, "zone": "Zone 1" }
//   [ {...Zone 1}, {...Zone 2}, {...Zone 3} ]
//
// The array form exists because a multi-zone device would otherwise open one
// HTTPS connection per zone — and against a deployed backend each of those
// costs a full TLS handshake, which is expensive on a microcontroller.
// Batching turns three handshakes into one.
//
// Field reference (only the numeric sensor values are required; omit
// booleans you have no sensor for and they default sensibly):
//   soilMoisture %, temperature °C, humidity %, rain bool, tankLevel %,
//   flowRate L/min, pumpOn bool, valveOpen bool, wifiConnected bool,
//   systemHealth "good"|"warning"|"fault", zone string
router.post('/ingest', async (req, res) => {
  const body = req.body;
  const isBatch = Array.isArray(body);
  const items = isBatch ? body : [body || {}];

  if (isBatch && items.length === 0) {
    return res.status(400).json({ error: 'Empty batch' });
  }
  if (items.length > 50) {
    return res.status(400).json({ error: 'Batch too large (max 50 readings)' });
  }

  // Validate everything up front so a bad entry can't leave a batch half
  // applied — either the whole request is good or none of it is stored.
  const payloads = [];
  for (let i = 0; i < items.length; i++) {
    const { payload, error } = toPayload(items[i] || {});
    if (error) {
      return res.status(400).json({ error: isBatch ? `readings[${i}]: ${error}` : error });
    }
    payloads.push(payload);
  }

  markRealReading(); // pauses the demo simulator while hardware is live

  const readings = [];
  for (const payload of payloads) {
    readings.push(await persistAndBroadcastReading(payload));
  }

  // `zones` piggybacks the control state onto this response — see
  // currentZoneModes() above. Devices can act on it and skip polling
  // GET /api/control/zones entirely.
  const zones = await currentZoneModes();

  res.status(201).json(
    isBatch
      ? { ok: true, count: readings.length, readings, zones }
      : { ok: true, reading: readings[0], zones }
  );
});

export default router;
