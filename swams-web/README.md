# SWaMS Web — Full Stack, Real-Time (React + Express + Socket.IO + MongoDB)

A fully functional SWaMS website: a React (Vite) frontend with four working
pages and a real navbar, talking to an Express + MongoDB backend over a
live WebSocket connection. A built-in sensor simulator acts as a virtual
ESP32 so the whole thing works right now — and the same backend is what
the mobile app (in the sibling `swams-app/` project) connects to, so both
show identical live data.

```
swams-web/
├── frontend/            React app (Vite, React Router, recharts, Socket.IO client)
├── backend/              Express API + Socket.IO + MongoDB models + simulator
└── firmware/esp32_swams/ Example Arduino sketch for real ESP32 + sensors
```

## Quick start (both servers at once)

```bash
npm run install:all
npm run dev
```

Backend on **http://localhost:4000**, frontend on **http://localhost:5173**.
Open the frontend URL — the Dashboard should show live-updating numbers
within a few seconds (that's the simulator, pushed over WebSocket).

## How real-time works here

- The backend's simulator (or your real ESP32, once connected) writes a
  reading and immediately **broadcasts it over Socket.IO** to every
  connected client — no polling, no refresh delay.
- Pump/valve/emergency-stop actions broadcast **instantly** too, not just
  on the next tick — toggle the pump and every open browser tab and phone
  updates within milliseconds.
- `backend/src/realtime/broadcast.js` is the single choke point both the
  simulator and the real ESP32 ingest route funnel through, so simulated
  and real data behave identically from the frontend's point of view.

## MongoDB

Default: `mongodb://127.0.0.1:27017/swams`. Install MongoDB locally, or use
a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster and put the
connection string in `backend/.env` as `MONGODB_URI=...`.

**The app still works without MongoDB connected** — every route falls back
to live in-memory data instead of erroring, so you can open the site
immediately while you set up Mongo. The Dashboard shows a "Demo data" pill
when this fallback is active.

## Connecting your real ESP32

1. Open `firmware/esp32_swams/esp32_swams.ino` in the Arduino IDE.
2. Fill in your WiFi credentials and your backend's LAN IP (not
   `localhost` — the ESP32 is a separate device on your network).
3. Replace the placeholder sensor-read functions with your actual sensor
   wiring (soil moisture, DHT22, rain, flow, water level — comments mark
   exactly where).
4. Flash it. It POSTs a JSON reading to `POST /api/readings/ingest` every
   5 seconds.
5. In `backend/.env`, set `SIMULATOR_ENABLED=false` so the simulator's
   fake data doesn't fight with your real sensor data.

From that point on, real readings flow: **ESP32 → WiFi → `/api/readings/ingest`
→ MongoDB → WebSocket broadcast → web app + mobile app**, all with zero
frontend code changes — they were already listening for the same event.

Pump/valve commands currently flow one direction (device → server). If you
want the app to command the pump, the simplest approach is having the
ESP32 poll `GET /api/readings/latest` each loop and act on the
`pumpOn`/`valveOpen` fields — see the commented example at the bottom of
the `.ino` file. An MQTT-based push-to-device approach is a natural
next step if you want commands to arrive instantly instead of on the next
poll.

## Run backend / frontend separately

```bash
# backend
cd backend && cp .env.example .env && npm install && npm run dev

# frontend
cd frontend && cp .env.example .env && npm install && npm run dev
```

Verify backend: `curl http://localhost:4000/api/health`

## The navbar & pages

`src/components/Navbar.jsx` uses React Router's `NavLink` for correctly
highlighted active state. Four real routes/URLs: `/` (Dashboard),
`/control`, `/analytics`, `/settings`. Collapses to a hamburger menu under
860px.

## What's wired up

- **Dashboard** — subscribes to the `reading` WebSocket event; AI Smart
  Mode recommendation is computed client-side from the live reading
  (instant, no extra round trip) using the same rule logic as the backend.
- **Control** — pump/valve toggles and emergency stop call real REST
  routes, which broadcast the new state over WebSocket immediately.
- **Analytics** — `/api/analytics/summary` and `/api/readings/history` (REST,
  since these are aggregate/historical, not a live stream).
- **Settings** — reads/writes `/api/settings`, persisted to MongoDB.
- **Garden / plants** — `Settings → My Garden` lets you create zones and
  assign a plant to each, either from a built-in 25-plant catalog
  (`backend/src/data/plantCatalog.js`, includes common Indian home-garden
  plants) or your own custom plant via **+ Add custom plant** (name, icon,
  water need, ideal moisture range — persisted to MongoDB via the
  `CustomPlant` model). Once assigned, AI Smart Mode uses that plant's real
  ideal range instead of one flat 55% threshold — a cactus and a tomato at
  the same soil reading get opposite recommendations. The Dashboard shows
  the assigned plant with its care info in a "My Garden" card.

## Deploying

**Frontend**: `npm run build` in `frontend/` → `dist/`. Deploy anywhere
static (Netlify, Vercel, GitHub Pages). SPA fallback config included
(`public/_redirects`, `vercel.json`).

**Backend**: deploy to Render, Railway, or Fly.io. Set `MONGODB_URI`
(Atlas recommended) and `SIMULATOR_ENABLED=false` once real hardware is
live. Update the frontend's `VITE_API_URL` (used for both REST and the
WebSocket connection) to the deployed backend URL before building.

**ESP32 in production**: point `SERVER_URL` in the `.ino` file at your
deployed backend's public URL instead of a LAN IP.

## Stack

React 19 · Vite · React Router 7 · recharts · Socket.IO (client + server) ·
Express 4 · Mongoose 8 · MongoDB · Fraunces + Manrope (Google Fonts)
