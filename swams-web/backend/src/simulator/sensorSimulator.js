import { persistAndBroadcastReading } from '../realtime/broadcast.js';
import { emitEvent } from '../realtime/io.js';
import Zone from '../models/Zone.js';

// Acts as a stand-in ESP32 whenever the real one is silent, so the dashboards
// always show something. As soon as the device POSTs to /api/readings/ingest
// the demo pauses; it resumes 30s after the device stops — see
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

// Real current weather for an Indian city via Open-Meteo (free, no key).
// Defaults to Ludhiana, Punjab; set SIM_LAT / SIM_LON to demo another city.
const LAT = process.env.SIM_LAT || '30.90';
const LON = process.env.SIM_LON || '75.85';
let weather = null; // { temperature, humidity, rain }
let weatherError = null;

export function getWeatherStatus() {
  return { weather, weatherError };
}

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
  return res.json();
}

// Open-Meteo first; it rate-limits shared cloud IPs (Render gets 429s), so
// wttr.in is the fallback. Both are free and keyless.
const SOURCES = [
  async () => {
    const { current: c } = await getJson(
      `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
        '&current=temperature_2m,relative_humidity_2m,rain'
    );
    return { temperature: c.temperature_2m, humidity: c.relative_humidity_2m, rain: c.rain > 0, source: 'open-meteo' };
  },
  async () => {
    const [c] = (await getJson(`https://wttr.in/${LAT},${LON}?format=j1`)).current_condition;
    return { temperature: +c.temp_C, humidity: +c.humidity, rain: +c.precipMM > 0, source: 'wttr.in' };
  },
];

async function refreshWeather() {
  const errors = [];
  for (const source of SOURCES) {
    try {
      weather = await source();
      weatherError = null;
      return;
    } catch (err) {
      errors.push(err.message);
    }
  }
  // All sources down — keep the last weather (or the jittered defaults below).
  weatherError = errors.join('; ');
  console.warn('[simulator] weather fetch failed:', weatherError);
}

// Mirrors the 3-zone ESP32 rig: shared weather, per-zone soil + relay.
const ZONES = ['Zone 1', 'Zone 2', 'Zone 3'];
const soil = { 'Zone 1': 48, 'Zone 2': 36, 'Zone 3': 55 };
const relayOn = { 'Zone 1': false, 'Zone 2': false, 'Zone 3': false };

async function zoneModes() {
  try {
    const zones = await Zone.find().select('name mode').lean();
    return Object.fromEntries(zones.map((z) => [z.name, z.mode]));
  } catch {
    return {}; // no DB — every zone runs auto
  }
}

// Demo data only fills in while the real device is silent. The ESP32 pushes
// every 5s, so 30s without a reading means it's off or unreachable.
const HARDWARE_TIMEOUT_MS = 30_000;
let lastRealReadingAt = 0;

export function markRealReading() {
  lastRealReadingAt = Date.now();
}

export function isDemoActive() {
  return Date.now() - lastRealReadingAt > HARDWARE_TIMEOUT_MS;
}

async function tick() {
  if (!isDemoActive()) return;
  if (weather) {
    // Small sensor noise on top of the real value so the gauges look alive.
    state.temperature = +jitter(weather.temperature, 0.3, -5, 50).toFixed(1);
    state.humidity = +jitter(weather.humidity, 1, 0, 100).toFixed(1);
    state.rain = weather.rain;
  } else {
    state.temperature = jitter(state.temperature, 0.4, 15, 42);
    state.humidity = jitter(state.humidity, 1.2, 20, 95);
  }

  const modes = await zoneModes();
  // Soil dries faster when hot and dry; same thresholds as the firmware's auto mode.
  const dryRate = 0.05 + Math.max(0, state.temperature - 10) * 0.004 + (100 - state.humidity) * 0.001;

  let anyOn = false;
  for (const zone of ZONES) {
    const mode = modes[zone] || 'auto';
    if (mode === 'on') relayOn[zone] = true;
    else if (mode === 'off' || state.rain) relayOn[zone] = false;
    else if (soil[zone] < 35) relayOn[zone] = true;
    else if (soil[zone] > 60) relayOn[zone] = false;

    soil[zone] += relayOn[zone] ? 1.2 : state.rain ? 0.3 : -dryRate;
    soil[zone] = Math.max(5, Math.min(95, soil[zone] + (Math.random() - 0.5) * 0.4));
    anyOn ||= relayOn[zone];
  }

  state.pumpOn = anyOn;
  state.valveOpen = anyOn;
  state.flowRate = anyOn ? +jitter(state.flowRate || 6, 0.6, 3, 12).toFixed(2) : 0;
  state.tankLevel = anyOn ? Math.max(0, state.tankLevel - 0.1) : Math.min(100, state.tankLevel + 0.05);
  state.soilMoisture = soil['Zone 1'];

  for (const zone of ZONES) {
    await persistAndBroadcastReading({
      ...state,
      soilMoisture: +soil[zone].toFixed(1),
      pumpOn: relayOn[zone],
      valveOpen: relayOn[zone],
      zone,
    });
  }
}

export function startSimulator(intervalMs = 4000) {
  refreshWeather().then(tick); // seed immediately so the API has data on first request
  setInterval(refreshWeather, 10 * 60 * 1000); // Open-Meteo updates every 15 min
  return setInterval(tick, intervalMs);
}
