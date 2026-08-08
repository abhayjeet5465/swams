import 'dotenv/config';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB } from './config/db.js';
import { startSimulator, getState } from './simulator/sensorSimulator.js';
import { setIO } from './realtime/io.js';

import readingsRoutes from './routes/readings.js';
import ingestRoutes from './routes/ingest.js';
import controlRoutes from './routes/control.js';
import aiRoutes from './routes/ai.js';
import analyticsRoutes from './routes/analytics.js';
import alertsRoutes from './routes/alerts.js';
import settingsRoutes from './routes/settings.js';
import plantsRoutes from './routes/plants.js';
import zonesRoutes from './routes/zones.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 4000;
const SIMULATOR_ENABLED = process.env.SIMULATOR_ENABLED !== 'false';

app.use(cors());
app.use(express.json());

// Static assets — currently just the converted soil-classification TF.js
// model, served here (not from the frontend) so both the web app and the
// mobile app can fetch it from the one backend URL they already know.
app.use(express.static(path.join(__dirname, '../public')));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'swams-backend', time: new Date().toISOString(), simulator: SIMULATOR_ENABLED });
});

app.use('/api/readings', readingsRoutes);
app.use('/api/readings', ingestRoutes); // adds POST /api/readings/ingest
app.use('/api/control', controlRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/alerts', alertsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/plants', plantsRoutes);
app.use('/api/zones', zonesRoutes);

app.use((req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: { origin: '*' },
});
setIO(io);

io.on('connection', (socket) => {
  // Send the current state immediately on connect so new clients don't
  // wait for the next tick to see something.
  socket.emit('reading', { ...getState(), createdAt: new Date().toISOString() });

  socket.on('disconnect', () => {});
});

async function start() {
  await connectDB();
  if (SIMULATOR_ENABLED) {
    startSimulator(4000); // virtual ESP32 — writes+broadcasts a reading every 4s
    console.log('[simulator] running — set SIMULATOR_ENABLED=false in .env once real hardware is sending data');
  } else {
    console.log('[simulator] disabled — waiting for real readings at POST /api/readings/ingest');
  }
  httpServer.listen(PORT, () => {
    console.log(`[server] SWaMS backend (HTTP + WebSocket) listening on http://localhost:${PORT}`);
  });
}

start();
