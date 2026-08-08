import { persistAndBroadcastReading } from '../realtime/broadcast.js';
import { emitEvent } from '../realtime/io.js';

// Acts as a stand-in ESP32 so the whole stack is functional end-to-end
// without real hardware connected yet. To go live: set SIMULATOR_ENABLED=false
// in backend/.env (so simulated and real data don't fight each other) and
// have your ESP32 POST to /api/readings/ingest instead — see
// backend/src/routes/ingest.js and firmware/esp32_swams/esp32_swams.ino.

let state = {
  soilMoisture: 42,
  temperature: 29.5,
  humidity: 61,
  rain: false,
  tankLevel: 78,
  flowRate: 0,
  pumpOn: false,
  valveOpen: false,
  wifiConnected: true,
  systemHealth: 'good',
};

function jitter(value, amount, min, max) {
  const next = value + (Math.random() - 0.5) * amount;
  return Math.max(min, Math.min(max, next));
}

export function getState() {
  return { ...state };
}

// Control actions update state immediately and broadcast right away, so
// the UI feels instant instead of waiting for the next simulator tick.
export function setPumpState(on) {
  state.pumpOn = on;
  state.valveOpen = on ? state.valveOpen : false;
  emitEvent('reading', { ...state, createdAt: new Date().toISOString() });
}

export function setValveState(open) {
  state.valveOpen = open;
  emitEvent('reading', { ...state, createdAt: new Date().toISOString() });
}

export function emergencyStopState() {
  state.pumpOn = false;
  state.valveOpen = false;
  state.flowRate = 0;
  emitEvent('reading', { ...state, createdAt: new Date().toISOString() });
}

async function tick() {
  state.soilMoisture = jitter(state.soilMoisture, 1.5, 5, 95);
  state.temperature = jitter(state.temperature, 0.4, 15, 42);
  state.humidity = jitter(state.humidity, 1.2, 20, 95);
  if (!state.rain && Math.random() < 0.01) state.rain = true;
  else if (state.rain && Math.random() < 0.2) state.rain = false;

  state.tankLevel = state.pumpOn ? Math.max(0, state.tankLevel - 0.3) : state.tankLevel;
  state.flowRate = state.pumpOn ? jitter(state.flowRate || 6, 0.6, 3, 12) : 0;

  return persistAndBroadcastReading({ ...state });
}

export function startSimulator(intervalMs = 4000) {
  tick(); // seed immediately so the API has data on first request
  return setInterval(tick, intervalMs);
}
