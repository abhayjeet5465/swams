import Reading from '../models/Reading.js';
import Alert from '../models/Alert.js';
import { emitEvent } from './io.js';

// How often a given zone's reading is actually written to MongoDB.
//
// Live dashboards are driven entirely by the WebSocket broadcast below — the
// database exists only for the Analytics page's history. So there's no reason
// to store every single tick: a 3-zone rig reporting every 5s would write
// ~52k documents/day, which is ~600-800MB at the 30-day TTL and overflows
// MongoDB Atlas's 512MB free tier in about three weeks.
//
// Broadcasting stays at full rate (the UI is as live as ever); only the write
// is throttled. 30s granularity is still far finer than any chart renders.
// Set PERSIST_INTERVAL_MS=0 to persist every reading (e.g. for debugging).
const PERSIST_INTERVAL_MS =
  process.env.PERSIST_INTERVAL_MS !== undefined ? Number(process.env.PERSIST_INTERVAL_MS) : 30_000;

// Last time each zone was written, keyed by zone name. Bounded by the number
// of zones (3 here), so it can't grow unbounded.
const lastPersistedAt = new Map();

function shouldPersist(zone) {
  if (PERSIST_INTERVAL_MS <= 0) return true;
  const now = Date.now();
  const last = lastPersistedAt.get(zone) || 0;
  if (now - last < PERSIST_INTERVAL_MS) return false;
  lastPersistedAt.set(zone, now);
  return true;
}

// Avoid spamming an identical alert every tick — only create one if the
// most recent alert of that title is more than 10 minutes old.
async function maybeAlert(type, title, message) {
  try {
    const recent = await Alert.findOne({ title }).sort({ createdAt: -1 });
    if (recent && Date.now() - recent.createdAt.getTime() < 10 * 60 * 1000) return null;
    const alert = await Alert.create({ type, title, message });
    emitEvent('alert', alert);
    return alert;
  } catch {
    return null; // non-fatal — DB may be offline
  }
}

// Broadcasts a reading (real or simulated) to every connected client, stores
// it periodically, and evaluates alert conditions. This is the single place
// both the simulator and the real ESP32 ingest route funnel through, so they
// behave identically from the frontend's point of view.
export async function persistAndBroadcastReading(payload) {
  const zone = payload.zone || 'default';
  let doc = null;

  if (shouldPersist(zone)) {
    try {
      doc = await Reading.create(payload);
    } catch {
      doc = null; // DB offline — fall through to broadcasting in-memory
    }
  }

  // Clients always get an update, whether or not this tick was stored, so
  // the dashboards stay live regardless of the persist interval or DB state.
  const broadcast = doc
    ? doc.toObject()
    : { ...payload, createdAt: new Date().toISOString(), _unpersisted: true };
  emitEvent('reading', broadcast);

  // Alerts are evaluated on every reading, not only persisted ones —
  // otherwise a dry-soil or tank-low warning could be delayed by up to
  // PERSIST_INTERVAL_MS, which defeats the point of an alert.
  if (typeof payload.tankLevel === 'number' && payload.tankLevel < 15) {
    await maybeAlert('warning', 'Tank low', 'Water tank level has dropped below 15%.');
  }
  if (payload.rain) {
    await maybeAlert('info', 'Rain detected', 'Irrigation will be delayed until rain clears.');
  }
  if (payload.soilMoisture < 20) {
    await maybeAlert('warning', 'Soil is dry', `Soil moisture is at ${payload.soilMoisture.toFixed(0)}%.`);
  }
  if (payload.systemHealth === 'fault') {
    await maybeAlert('danger', 'System fault', 'The system reported a fault condition.');
  }

  return broadcast;
}
