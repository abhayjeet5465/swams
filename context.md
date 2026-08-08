  # SWAMS — Project Context

> Living document. Update this file whenever you make structural changes
> (new routes, models, screens, pages, or folders) so future sessions don't
> need to re-explore the whole repo. Keep entries short and factual.

Last updated: 2026-08-05

## What this project is

Smart Water Management System (SWAMS) — IoT irrigation/water monitoring
platform with three main parts that share one backend:

1. **swams-web/backend** — Express + Socket.IO + MongoDB API. Source of truth.
2. **swams-web/frontend** — React (Vite) web dashboard.
3. **swams-app** — React Native (Expo) mobile app, talks to the same backend.
4. **swams-web/firmware** — Arduino sketch for a real ESP32 (soil moisture,
   DHT22, rain, flow, water level sensors + pump/valve relay).

There is also a root-level legacy `README.md` describing an older/aspirational
architecture (JWT auth, "mobile" folder, "hardware" folder) that does **not**
match the actual current folder layout — treat `swams-web/README.md` as the
authoritative one.

## Repo layout

```
Smart-Water-Managemnet-System/
├── README.md                  legacy/aspirational root readme (outdated structure)
├── context.md                 this file
├── swams-app/                 Expo React Native mobile app
│   └── src/
│       ├── components/        GlassCard, WaterGauge, SensorCard, StatusPill, MiniLineChart,
│       │                      GardenManagerMobile, PlantPickerModal, ConnectionStatus, ErrorBoundary
│       ├── context/            ThemeContext.js (light/dark theme)
│       ├── data/               api.js, sensorService.js (backend calls + socket)
│       ├── navigation/         BottomTabs.js
│       ├── screens/            DashboardScreen, AnalyticsScreen, PumpControlScreen, SettingsScreen
│       ├── theme/              theme.js
│       └── utils/              haptics.js
└── swams-web/
    ├── package.json            root scripts: install:all / dev (runs both backend+frontend)
    ├── backend/                Express API (port 4000)
    │   └── src/
    │       ├── config/db.js            Mongo connection (falls back to in-memory demo data if no DB)
    │       ├── data/plantCatalog.js    25 built-in plants (Indian home garden focus)
    │       ├── models/                 Reading, Zone, CustomPlant, Alert, Settings (Mongoose)
    │       ├── realtime/                io.js (socket singleton), broadcast.js (single emit choke point)
    │       ├── routes/                 readings, ingest, control, ai, analytics, alerts, settings, plants, zones
    │       ├── services/plantResolver.js
    │       ├── simulator/sensorSimulator.js   virtual ESP32, writes+broadcasts every 4s when enabled
    │       ├── utils/aiRecommendation.js      rule-based "Smart Mode" watering recommendation logic
    │       └── server.js               app entry: express + http + socket.io setup, mounts all routes
    ├── frontend/                React (Vite) web dashboard (port 5173)
    │   └── src/
    │       ├── api/             client.js (REST), socket.js (Socket.IO client), useLiveReading.js (hook)
    │       ├── components/      GardenManager, GlassCard, Navbar, StatCard, StatusPill, WaterGauge
    │       ├── context/         ThemeContext.jsx
    │       ├── pages/           Dashboard, Control, Analytics, Settings  (routes: /, /control, /analytics, /settings)
    │       ├── styles/          theme.css, components.css
    │       ├── utils/aiRecommendation.js   client-side mirror of backend AI logic (avoids round trip)
    │       └── App.jsx          React Router setup
    └── firmware/esp32_swams/esp32_swams.ino   real ESP32 sketch, POSTs to /api/readings/ingest every 5s
```

## Backend API surface (mounted in `server.js`)

- `GET  /api/health` — service status + whether simulator is enabled
- `/api/readings` (readings.js) — latest/history reading queries
- `/api/readings/ingest` (ingest.js) — `POST`, real ESP32 (or simulator) pushes a reading here
- `/api/control` — pump/valve toggle + emergency stop (broadcasts instantly over socket)
- `/api/ai` — Smart Mode recommendation endpoint (mirrors `utils/aiRecommendation.js`)
- `/api/analytics` — `/summary` and history aggregates for the Analytics page
- `/api/alerts` — alert list/read state
- `/api/settings` — read/write app settings (single doc keyed `default`), incl. moisture threshold, notifications, holiday mode, rain delay
- `/api/plants` — built-in plant catalog + custom plants (CustomPlant model)
- `/api/zones` — garden zones, each optionally assigned a `plantId`

## Real-time model

- Socket.IO server created in `server.js`, singleton stored via `realtime/io.js`.
- `realtime/broadcast.js` is the **single choke point** — both the simulator
  and the real `/api/readings/ingest` route funnel through it, so simulated
  and real sensor data behave identically to clients.
- On socket connect, server immediately emits current `reading` state (no
  wait for next tick).
- Frontend subscribes via `api/socket.js` + `useLiveReading.js` hook; mobile
  app via `src/data/sensorService.js`.

## Data model quirks worth remembering

- `Reading` documents auto-expire after 30 days (TTL index) — raw history
  beyond that is gone; Analytics aggregates on the fly from what's left.
- Backend works with **no MongoDB connected** — routes fall back to
  in-memory demo data (frontend shows a "Demo data" pill in that state).
- `Zone.plantId` references `plantCatalog.js` ids, or is `null` (unassigned),
  or can point to a `CustomPlant` doc for user-defined plants.
- AI Smart Mode: uses a flat 55% moisture threshold when no plant assigned
  to a zone; once a plant (catalog or custom) is assigned, uses that plant's
  `idealMoistureMin/Max` instead.

## Environment / running locally

- `swams-web/`: `npm run install:all && npm run dev` from `swams-web/` root
  runs backend (4000) + frontend (5173) together. Each also has its own
  `.env.example` to copy to `.env`.
- Backend env: `MONGODB_URI` (default `mongodb://127.0.0.1:27017/swams`),
  `SIMULATOR_ENABLED` (default true — set `false` once real ESP32 is live).
- Frontend env: `VITE_API_URL` — used for both REST and WebSocket, must be
  updated to deployed backend URL before building for prod.
- `swams-app/`: `npm start` (Expo). Uses same backend via `src/data/api.js`.
- ESP32 firmware: edit WiFi creds + backend LAN IP in the `.ino` file
  (not `localhost`, since it's a separate device on the network).

## Stack summary

- **Backend**: Node.js (ESM, `type: module`), Express 4, Mongoose 8, Socket.IO 4, dotenv, cors.
- **Web frontend**: React 19, Vite, React Router 7, recharts, Socket.IO client, oxlint.
- **Mobile**: Expo ~54, React Native 0.81, React Navigation 7, react-native-svg, expo-blur/haptics/linear-gradient.
- Fonts: Fraunces + Manrope (Google Fonts) used on both web and mobile for consistent branding.

## Known inconsistencies to be aware of

- Root `README.md` describes a different (older/aspirational) folder layout
  than what actually exists (`backend`/`frontend`/`mobile`/`hardware` at
  root, JWT auth, MongoDB-required). Actual code lives under `swams-web/`
  and `swams-app/`, and Mongo is optional (in-memory fallback). Don't trust
  the root README for structure/setup — use `swams-web/README.md`.

## Data persistence — is sensor data actually saved to the DB?

Yes, confirmed live: the write path is `simulator/sensorSimulator.js` (or
the real ESP32 hitting `POST /api/readings/ingest`) → both call the single
choke point `realtime/broadcast.js#persistAndBroadcastReading()`, which:

1. `Reading.create(payload)` — writes the doc to MongoDB first.
2. `emitEvent('reading', doc)` — then broadcasts the *saved* doc (with its
   real Mongo `_id`) over Socket.IO to all connected clients.
3. Evaluates alert thresholds (tank <15%, rain detected, soil <20%, system
   fault) and creates an `Alert` doc (rate-limited to one per title per 10
   min) if triggered.

If MongoDB is unreachable, `Reading.create` throws, is caught, and the
function still broadcasts an in-memory-only doc (`_unpersisted: true`) so
the UI keeps working — but that tick's data is lost, not queued/retried.

**Verified locally**: local MongoDB is connected (`mongodb://127.0.0.1:27017/swams`)
and `GET /api/readings/history?range=day` returns real documents with Mongo
`_id`s generated by the simulator — persistence is working end-to-end right
now, no ESP32 required.

## Do you need to connect a real ESP32?

**Not required for development/testing** — the built-in simulator
(`backend/src/simulator/sensorSimulator.js`) already acts as a fake ESP32:
it generates plausible sensor values every 4s and pushes them through the
exact same `persistAndBroadcastReading()` path a real device would use, so
web dashboard, mobile app, DB persistence, and alerts all work identically
whether the data is simulated or real.

You'd only connect a **real ESP32** when you want actual physical
sensor readings (soil moisture probe, DHT22, rain sensor, flow sensor,
water level, relay-driven pump) instead of synthetic data. To do that:

1. Flash `firmware/esp32_swams/esp32_swams.ino` with real WiFi creds and
   this machine's LAN IP (not `localhost`).
2. Wire up real sensors, replacing the placeholder read functions (comments
   mark exactly where in the `.ino` file).
3. Set `SIMULATOR_ENABLED=false` in `backend/.env` so the fake and real data
   streams don't fight each other/interleave in the DB.
4. The ESP32 then POSTs a JSON reading to `POST /api/readings/ingest` every
   5s, which persists + broadcasts exactly like the simulator did.

Pump/valve control is currently one-directional (device → server only); to
have the app command a real pump, the ESP32 needs to poll
`GET /api/readings/latest` and act on `pumpOn`/`valveOpen` (commented
example at the bottom of the `.ino` file), or an MQTT push-to-device layer
would need to be added as a future improvement.

## Current local dev state (as of this session)

Everything below was started and verified working in this session; restart
per the "Environment / running locally" section above if these processes
have since been stopped.

- **Backend**: running via `swams-web` root `npm run dev` (task installs:
  `npm run install:all` + root `npm install` for `concurrently`, `.env`
  files created from `.env.example`). Connected to local MongoDB at
  `mongodb://127.0.0.1:27017/swams`. Simulator active, ticking every 4s.
  Health check: `curl http://localhost:4000/api/health`.
- **Web frontend**: same `npm run dev` process (concurrently), Vite on
  `http://localhost:5173`.
- **Mobile app**: `swams-app/.env` had a stale `EXPO_PUBLIC_API_URL` LAN IP
  (`192.168.29.15`) from a previous network — updated to this machine's
  current IP (`172.16.38.45`) since Expo Go on a phone can't resolve
  `localhost` (that would mean the phone itself). Started via `npm start`
  in `swams-app/`; Metro bundler on port 8081. Connect from Expo Go via
  `exp://172.16.38.45:8081` (manual entry, since QR doesn't render in a
  non-interactive/background shell).
- **Note**: LAN IP is machine/network-dependent and will go stale again if
  this PC changes networks (home vs. office WiFi, VPN, etc.) — re-check
  with `ipconfig` (look for IPv4 Address) and update `swams-app/.env`
  whenever mobile-device testing stops reaching the backend.

## In-progress initiative: real ESP32 + MobileNet soil/plant classification + free deployment

Goal (as of 2026-08-05): (1) connect a real ESP32 for live sensor data
instead of the simulator, (2) add ML-based soil-type (and plant-type)
classification from photos, (3) deploy the whole thing for free.

### Existing trained models found (outside this repo, sibling folder)

`C:\Users\abhay\OneDrive\Desktop\SWAMS\swams_project\` is an **older,
separate prototype** (own git repo, not part of this SWAMS-web/app repo)
containing a working Flask inference server (`app.py`) plus two trained
Keras models. This is the source of truth for class labels/preprocessing —
read `app.py` there before rebuilding any of this.

- **Soil model** — `soil_mobilenet_best.keras` (also copied to this repo's
  root as `soil_mobilenet_best.keras`, byte-identical `config.json`
  confirmed). Architecture: MobileNetV2 (1.00, 224×224×3 input) →
  GlobalAveragePooling2D → Dropout → Dense(3, softmax). Saved in Keras v3
  folder format (`config.json` + `model.weights.h5` + `metadata.json`, no
  class names embedded in the file itself).
  - **Classes, in trained order**: `["soil1_sandy", "soil2_loamy", "soil3_clay"]`
  - Soil water-retention coefficients used downstream: sandy=0.6, loamy=1.0, clay=1.5
- **Plant model** — `plant_classifier.keras` (single-file format, only in
  `swams_project/`, NOT yet copied into this repo). 6 classes with
  irrigation Kc coefficients:
  `cat1_drought_succulent`(0.4), `cat2_low_ornamental`(0.6),
  `cat3_moderate_shrub`(0.85), `cat4_highwater_fern_tropical`(1.1),
  `cat5_herbs_medicinal`(1.1), `cat6_fruiting_vegetable`(1.3)
- **Preprocessing (critical, must match exactly on conversion)**: resize to
  224×224, RGB, `array / 255.0` (simple 0–1 rescale) — **not** the standard
  `tf.keras.applications.mobilenet_v2.preprocess_input` ([-1,1] scaling).
  Get this wrong and predictions will be silently garbage.
- **Combined logic** (`swams_project/app.py`): given a plant photo + soil
  photo, computes `irrigation_index = weighted_plant_kc / weighted_soil_retention`
  (each weighted by that model's softmax confidence across all classes, not
  just the top class), then buckets into low/moderate/high irrigation need
  at thresholds 0.7 / 1.1.
- `swams_project/index.html` is a rough working single-page UI for this
  (upload plant + soil photo → calls Flask `/analyze` → shows result) — a
  useful reference for the UX/response shape, but not part of this repo and
  not something to just copy in as-is (no styling consistency with the
  actual SWaMS design system).
- `swams_project/requirements.txt` was empty — Python deps (tensorflow,
  flask, flask-cors, pillow) aren't pinned anywhere; note this if
  reproducing the Flask server.

### What was built (soil photo classification — DONE, 2026-08-05)

Client-side TensorFlow.js inference, not a backend endpoint — keeps the ML
path free/serverless-friendly and avoids needing a persistent Python
process. Implemented for **both web and mobile**.

- **Model files**: `swams-web/backend/public/models/soil-mobilenet/`
  (`model.json` + 3 weight shards, ~8.8MB, TFJS **graph model** format —
  not layers-model, since conversion went through a SavedModel export, see
  "How the conversion was actually done" below). Served as static files by
  `express.static` added in `server.js`, reachable at
  `${API_URL}/models/soil-mobilenet/model.json` from both the web frontend
  and the mobile app (hosting it on the backend means neither client needs
  new config — they already know the backend URL).
- **Web**: `frontend/src/utils/soilClassifier.js` — `@tensorflow/tfjs`,
  `tf.loadGraphModel`, `tf.browser.fromPixels`. Wired into
  `GardenManager.jsx`'s custom-plant form: a "📷 Detect Soil from Photo"
  button (hidden `<input type="file" accept="image/*" capture="environment">`
  behind it) next to the existing "✨ Auto-Fill with AI" button. Sets
  `form.soilType` from the prediction, shows a confidence note, user can
  still override via the existing dropdown.
- **Mobile**: `swams-app/src/data/soilClassifier.js` — same contract,
  using `@tensorflow/tfjs-react-native`'s `decodeJpeg` +
  `expo-file-system`'s new `File` class (`.arrayBuffer()`) to read the
  photo. Wired into `GardenManagerMobile.js` the same way, using
  `expo-image-picker` (camera if permission granted, else library) to
  source the photo.
- **Class mapping**: `SOIL_CLASSES = ['soil1_sandy', 'soil2_loamy', 'soil3_clay']`
  → UI labels `Sandy`/`Loamy`/`Clay` (matching the existing dropdown's
  exact strings). The dropdown's 4th option, `Silty`, has no model class —
  stays manual-only, and the UI says so.
- **Preprocessing** (both platforms): resize 224×224 → RGB → `/255.0` —
  matches training exactly (see above; do not "fix" this to standard
  MobileNetV2 `[-1,1]` preprocessing, that would break it).

#### Mobile dependencies added (and why each was needed — all discovered via trial, not obvious upfront)

Installed with `npm install --legacy-peer-deps` (not `expo install`) for
the TF-related ones, because `@tensorflow/tfjs-react-native@1.0.0`'s
`peerDependencies` (`expo-gl@^13`) predate Expo SDK 54's `expo-gl@~16` —
the package is unmaintained for current Expo versions, so npm's strict
peer resolution blocks a plain install. The peer version mismatch has not
caused any actual runtime issues in this repo's usage:

- `@tensorflow/tfjs`, `@tensorflow/tfjs-react-native` — inference.
- `expo-image-picker`, `expo-file-system` (already-updated to their normal
  `expo install`-resolved versions) — photo capture/read.
- `@react-native-async-storage/async-storage`, `expo-camera`,
  `react-native-fs` — **not used directly anywhere in this codebase.**
  `tfjs-react-native`'s `index.js` unconditionally
  `export * from './camera/camera_stream'` and `bundle_resource_io.js`
  unconditionally `require('react-native-fs')` inside a (per its own
  comment) dead code path — Metro's bundler still needs every statically
  reachable `require`/`import` to resolve to a real package even if that
  branch never executes, so these had to be installed as inert
  peer-satisfying dependencies. Found by deliberately curling Metro's
  `/index.bundle` endpoint to force a full bundle and surface resolution
  errors one at a time — do this again after any `@tensorflow/tfjs-react-native`
  version bump, in case the new version needs a different set.
- `swams-app/metro.config.js` (new file) —
  `config.resolver.unstable_enablePackageExports = false;`. Without this,
  Metro's newer "package.json exports field" resolution picks
  `@tensorflow/tfjs-backend-cpu`'s Node-only build instead of its RN/browser
  build, and bundling fails. This is a known upstream `tfjs`/Metro
  incompatibility, not specific to this repo.
- `app.json` — added `NSCameraUsageDescription` /
  `NSPhotoLibraryUsageDescription` (iOS) and the `expo-image-picker` plugin
  block (camera permission string). **Caveat**: custom permission strings
  only take effect in a real dev/production build (EAS); Expo Go uses its
  own precompiled binary with generic permission text, so testing via Expo
  Go will show Expo Go's default prompt wording, not this custom copy —
  functionally identical, just different text, until a real build exists.

#### How the conversion was actually done (Python env pain — read before redoing this)

This ran into ~2 hours of Windows-specific Python packaging problems
before landing on a working recipe. Key lessons if this ever needs
re-running (e.g. for the plant model, or a retrained soil model):

1. **`C:\` root is not writable** for this user — `python -m venv C:\foo`
   silently no-ops (exit 0, nothing created). Always create venvs under
   `C:\Users\<user>\...` instead.
2. **`tensorflowjs`'s Python package is a dependency minefield** on
   Windows: pip's normal resolver hits `resolution-too-deep` on the
   `jax`/`flax` chain (use `--use-deprecated=legacy-resolver`); `flax`'s
   `orbax-checkpoint` dependency ships test-fixture files with paths
   exceeding Windows' 260-char limit even inside a short venv path
   (worked around by downloading the wheel, stripping
   `testing/compatibility/*` entries with a small Python zipfile script,
   and `pip install --no-deps` on the patched wheel — see the pattern, not
   the exact files, they weren't kept); `tensorflow_decision_forests`
   (a `tensorflowjs` dependency, irrelevant to this project — only used
   for decision-forest model conversion) ships prebuilt native `.so` ops
   tied to one exact TensorFlow version and breaks on any other — fixed by
   **stubbing it out** (`tensorflow_decision_forests/__init__.py` as an
   empty file — its only use in `tensorflowjs`'s converter is an
   unconditional top-level `import`, no attributes ever accessed);
   uninstalling `tensorflow-intel` breaks the `tensorflow` package on
   Windows (it's not optional cruft — it's where the real implementation
   ships for some TF versions) — if that happens, `pip install
   --force-reinstall --no-deps tensorflow==<version>` repairs it.
3. **Two-step conversion, not one**: the `.keras` file's `config.json` is
   Keras-3-format (`InputLayer` uses `"batch_shape"`, not the older
   `"batch_input_shape"`), so it needs a modern TF/Keras (this repo used TF
   2.21) to `model_from_json` + `load_weights` it correctly. But
   `tensorflowjs`'s actual JS-conversion step needs a TF version old
   tensorflow_hub is happy with too (worked around by the TDF stub above,
   avoiding the need to downgrade TF at all). So: (a) load the model in a
   plain modern-TF script and `model.export(dir)` it to a portable
   SavedModel — verified **bit-exact** against the original Keras model's
   predictions on identical input — then (b) run
   `tensorflowjs_converter --input_format=tf_saved_model` on that
   SavedModel dir. Decoupling these two steps sidesteps every
   Keras-version-vs-tensorflowjs-version conflict.
4. Verify the *result*, not just that the command exited 0: compared
   `keras_model.predict(x)` vs `tf.saved_model.load(dir)` on the same
   random input before trusting the conversion — caught nothing wrong
   here, but would have caught a silent preprocessing/graph mismatch.

### Not yet done

- **Plant classifier** (`plant_classifier.keras`, 6 classes, in
  `swams_project/` only) — not converted or wired up. Same recipe as the
  soil model would apply; the user only asked for soil classification this
  round.
- **Real ESP32**: firmware unchanged, still points at whatever LAN IP was
  last set in the `.ino` file. No code changes needed here — see the
  Phase 6 wiring notes below once deployment (next item) gives it a public
  URL to target instead.
- **Deployment**: accounts not created, nothing actually deployed yet —
  see the runbook immediately below. This needs the user (browser
  login/account creation can't be done from this non-interactive session).

## Deployment runbook (free tier: Vercel + Render + MongoDB Atlas)

Not yet executed — the user needs to do the account-creation/login steps.
Split: **frontend → Vercel**, **backend → Render**, **DB → MongoDB Atlas**.
(Vercel's serverless functions can't host the backend — it needs a
persistent process for Socket.IO's WebSocket connections, which Render's
free web-service tier supports and Vercel's does not.)

### 1. MongoDB Atlas (free M0 cluster)
1. Sign up at mongodb.com/atlas → Create a free "M0" shared cluster (any
   region).
2. Database Access → add a database user (username/password).
3. Network Access → Add IP Address → "Allow access from anywhere"
   (`0.0.0.0/0`) — needed since Render's outbound IP isn't fixed on the
   free tier.
4. Connect → Drivers → copy the `mongodb+srv://...` connection string.

### 2. Render (backend, free web service)
1. Sign up at render.com, connect the GitHub repo.
2. New → Web Service → select this repo.
3. **Root directory**: `swams-web/backend`
4. **Build command**: `npm install`
5. **Start command**: `npm start`
6. Environment variables:
   - `MONGODB_URI` = the Atlas connection string from step 1 (include the
     database name, e.g. `.../swams?retryWrites=true...`)
   - `SIMULATOR_ENABLED` = `true` initially (flip to `false` once a real
     ESP32 is sending data)
   - `GEMINI_API_KEY` = only if using the Gemini-backed `/api/ai/resolve-plant`
     path (optional — has a local fallback resolver already, see
     `backend/src/routes/ai.js`)
7. Deploy. Note the resulting URL, e.g. `https://swams-backend.onrender.com`.
   Free tier sleeps after inactivity — first request after idle takes
   ~30-60s to wake up.

### 3. Vercel (frontend)
1. Sign up at vercel.com, import the same GitHub repo.
2. **Root directory**: `swams-web/frontend` (has its own `vercel.json`
   with the SPA rewrite already).
3. Environment variable: `VITE_API_URL` = the Render URL from step 2.
4. Deploy (`vite build` — already the default build command Vercel
   detects).

### 4. Point mobile + ESP32 at the deployed backend
- `swams-app/.env`: `EXPO_PUBLIC_API_URL=<Render URL>` — replaces the LAN
  IP, so the app works from any network, not just the same WiFi as a dev
  machine. Restart Expo after changing it.
- **ESP32**: no reflash. Open the device dashboard (`http://<device-ip>/`),
  type the full Render URL into the **SWaMS Sync** box, Save. It is stored
  in NVS and survives reboots. **The `https://` prefix is required** — the
  firmware picks TLS vs plain TCP from the scheme, and entering a bare
  host defaults to `http://`, which Render will refuse.
- The soil-classification model URL (`${API_URL}/models/soil-mobilenet/model.json`)
  updates automatically for both, since it's derived from the same
  `API_URL`/`VITE_API_URL` env var — no separate config needed.

### Deployment-specific gotchas (learned the hard way)

- **HTTPS is mandatory for the device.** Render and every comparable free
  host serve HTTPS only and 301 plain HTTP. The firmware handles this via
  `WiFiClientSecure` + `setInsecure()` (no CA pinning — a pinned cert would
  need a reflash on every rotation). `HTTPC_STRICT_FOLLOW_REDIRECTS` does
  **not** follow redirects for POST, and a plain `WiFiClient` can't upgrade
  to TLS anyway, so `http://` against Render simply fails. Enter `https://`.
- **Timeouts must be generous.** A TLS handshake takes 1–3s on an ESP32.
  `HTTP_TIMEOUT_MS` is 10s / `HTTP_CONNECT_MS` 6s for this reason; the
  original 2s budget would time out on nearly every cloud request.
- **Readings are batched** into one POST precisely because each HTTPS
  request costs a handshake. `POST /api/readings/ingest` accepts an array
  as well as a single object.
- **Render free tier sleeps after ~15 min idle** (30–60s cold start), but
  the ESP32's 5s pushes keep it permanently awake. That consumes the full
  750 free instance-hours/month — fine for one service, not for two.
- **Atlas M0 is 512MB.** See `PERSIST_INTERVAL_MS` in
  `backend/src/realtime/broadcast.js`: writes are throttled to one per zone
  per 30s (~110MB steady state) while broadcasts stay at full rate. Without
  that throttle the same workload is ~600–800MB and overflows M0 in about
  three weeks. Do not "simplify" the throttle away.
- **`latest-by-zone` reads from Mongo**, so a freshly-loaded page can show
  data up to `PERSIST_INTERVAL_MS` old for a moment before the first
  WebSocket tick replaces it. Expected, not a bug.
- **Flash budget**: adding TLS cost only ~450 bytes (84% of the default
  1.2MB app partition) because mbedTLS is already linked by WiFi/HTTPClient.
  No partition-scheme change is required, despite what one might expect.

---

## Hardware architecture (current — read this before touching firmware)

The ESP32 is **both a server and a backend client**:

1. It hosts its **own dashboard** at `http://<device-ip>/` (WebServer on port
   80, AJAX-polled `/data` every 1s). This is fully self-contained and works
   with **no backend at all** — irrigation logic is local and autonomous, so
   a dead server never stops the plants getting water. Do not "simplify" this
   away.
2. It **syncs with the SWaMS backend** when reachable:
   - pushes one reading per zone → `POST /api/readings/ingest` (~5s)
   - polls desired modes → `GET /api/control/zones` (~4s)
   - pushes locally-made mode changes → `POST /api/control/zone`

**The device polls; the server never calls the device.** That's deliberate —
the ESP32 sits behind NAT on a phone hotspot, so a cloud-deployed backend
could never reach it. Polling works identically on a LAN and over the
internet post-deployment, with zero code change.

**Backend host is stored in NVS** (`Preferences`, key `swams/backend`) and
editable from the device's own dashboard (`/setbackend?host=ip:port`) — no
reflash when the hotspot IP moves. Defaults to `DEFAULT_BACKEND` in the sketch.

### Sensor topology (drives all dashboard layouts)

- **Per-zone (×3)**: soil moisture sensor, relay
- **Shared (×1)**: DHT22 (temp+humidity), rain rheostat, YF-S201B flow meter

So all UIs render shared environment stats **once** and only fan out
soil/relay per zone. Every zone's reading carries the same temp/humidity/
rain/flow values — that's expected duplication, not a bug.

### Zone modes

Tri-state per zone, stored on `Zone.mode` (`auto` | `on` | `off`):
- `auto` — device decides from its own raw soil threshold (`SOIL_THRESHOLD`)
- `on` — relay forced open. **Deliberately ignores the rain sensor** (the
  user's own `decideRelay()` semantics — do not "fix" this)
- `off` — relay forced shut

Emergency Stop sets **all** zones to `off` (on real hardware there is no
single pump to halt).

### Known gaps / gotchas

- **No water-level sensor** — `tankLevel` is omitted by the firmware and
  defaults to 100 server-side. Tank-low alerts will never fire.
- **Soil calibration matters.** `SOIL_DRY_RAW`/`SOIL_WET_RAW` convert raw ADC
  to the 0-100% the AI Smart Mode compares against each plant's ideal range.
  Observed dry readings on this rig were ~3990-4079, so `SOIL_DRY_RAW` is set
  to 4095; `SOIL_WET_RAW` (1500) is still a guess and needs a water-dip test.
  Bad calibration → confidently wrong watering advice.
- **Old `Terrace Garden` readings** linger in Mongo from the simulator era.
  The UIs iterate `Zone` documents (not distinct reading-zone strings), so
  they don't appear; they age out via the 30-day TTL.
- `swams-app` mobile screens require zones to exist in the DB — with none,
  the Control screen shows the `ConnectionStatus` placeholder.

## Changelog (append new entries here, most recent first)

- 2026-08-08 — **Deployment prep (code side complete; cloud accounts still
  pending).** Repo hygiene: the previous commit had **27,264 node_modules
  files** tracked and the whole tree staged as deleted (an abandoned
  `git rm -r --cached .`); added a root `.gitignore` + `swams-app/.gitignore`
  (the latter didn't exist), untracked node_modules / `.env` / `.expo`, and
  removed two stray Python venvs (`tfjsenv/`, `tfjs_env3/`) that had been
  created inside the repo during the model conversion. Committed the whole
  project cleanly — nothing from the prior sessions had ever been committed.
  Code: throttled DB writes (see `PERSIST_INTERVAL_MS`), added batch ingest,
  and rewrote the firmware's network layer around one scheme-aware
  `httpRequest()` helper supporting both http and https. **Correction to an
  earlier claim in this file**: TLS does *not* require a partition-scheme
  change — measured at 84% flash on both `esp32:esp32:esp32` and
  `esp32doit-devkit-v1`, only ~450 bytes more than before. Remaining for the
  user: create the new GitHub repo under `abhayjeet70`, push, then Atlas →
  Render → Vercel per the runbook above.

- 2026-08-08 — **Hardware loop confirmed working on the real ESP32.** Verified
  live, not just in theory: readings arriving 2-3s fresh from all 3 zones;
  device self-reports `synced: true`; setting a zone to `off` from the backend
  made the **physical relay actually switch off** (mode 0→2, relay True→False)
  within one poll cycle; tapping Auto on the ESP32's own dashboard propagated
  **up** to the backend. Both directions of the loop are proven end to end.
  Debug notes for next time: (a) the user has a second, older copy of the
  sketch at `C:\Users\abhay\OneDrive\Desktop\SWAMS\sketch_apr16a\final\final.ino`
  — flashing that one silently reverts all backend sync; the fastest check is
  whether the device dashboard shows the "SWaMS Sync" panel, or
  `curl http://<device>/setbackend` returning 404 (old) vs 200 (new).
  (b) `[push] failed (-1/-5)` in Serial means the backend was unreachable, most
  likely simply not running — check `curl localhost:4000/api/health` before
  suspecting firewall. Windows Firewall already permits Node inbound on the
  Public profile, and the hotspot ("Abhay") is classified Public, so it is not
  the usual culprit. (c) Installed ArduinoJson 7.4.3 via the arduino-cli
  bundled inside the Arduino IDE at
  `AppData\Local\Programs\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe`
  (use `--config-file C:\Users\abhay\.arduinoIDE\arduino-cli.yaml`); sketch
  compiles clean at 84% flash on `esp32:esp32:esp32doit-devkit-v1`.

- 2026-08-08 — **Per-zone architecture.** The user rebuilt the ESP32 as a
  standalone web server with tri-state per-zone control; connected it to
  SWaMS end-to-end. Backend: added `Zone.mode`, a `{zone:1, createdAt:-1}`
  index on `Reading`, `GET /api/readings/latest-by-zone` (aggregate: newest
  reading per zone), `GET /api/control/zones` (firmware poll target),
  `POST /api/control/zone`, and reworked emergency-stop to force all zones
  off; `zones.js` PUT now whitelists `mode` and the no-DB fallback returns
  Zone 1/2/3. Firmware: rewrote `esp32_swams.ino` as the user's server sketch
  **plus** backend push/poll, NVS-persisted backend host editable from the
  device dashboard, `soilToPercent()` recalibrated for this rig's actual dry
  readings, and short (2s) HTTP timeouts so a dead backend can't stall the
  irrigation loop. Web + mobile: new `useLiveReadingsByZone` hook /
  `subscribeByZone()` that bucket readings into a `{[zone]: reading}` map —
  **this fixes a real bug**: previously all 3 zones' readings overwrote each
  other on the single `reading` socket event, so the dashboard would have
  cycled between zones as if they were one sensor. Dashboards now show shared
  environment stats once + a per-zone strip; Control pages replaced the
  global pump/valve toggles (which mapped to no real hardware) with 3
  tri-state zone cards + global Emergency Stop. Verified with curl end-to-end
  (3 distinct zone readings, mode set/poll/persist, emergency-stop-all,
  400/404 validation), `vite build`, and Metro bundles for android + ios.
  **Not verified**: real device on real hardware — the user still needs to
  flash and confirm (see the two blockers noted at handoff: the PC must join
  the same network as the ESP32, and `DEFAULT_BACKEND` must match the PC's
  IP on that network).

- 2026-08-08 — Removed the fake `tankLevel` placeholder from the ESP32
  firmware (user has no water-level sensor wired) and made `tankLevel`
  genuinely optional end-to-end instead of papering over it with a fake
  device-side reading: `Reading.tankLevel` schema changed from
  `required: true` to `default: 100`, `ingest.js` no longer requires it
  and only sets it on the payload if the device actually sent a number.
  Verified via curl: POSTing a reading with no `tankLevel` field
  succeeds and the stored doc shows `tankLevel: 100`. Also set
  `SERVER_URL` in the `.ino` to the user's actual current LAN IP
  (`192.168.29.13`, confirmed from their Windows WiFi status screenshot —
  network is "JioFiber 5G"). User has filled in their own
  `WIFI_SSID`/`WIFI_PASSWORD` in the `.ino` directly.
- 2026-08-05 — Replaced the generic placeholder `firmware/esp32_swams/esp32_swams.ino`
  with the user's actual wired hardware sketch (3x soil moisture sensors →
  3 independent zones, 3x relays, DHT22, rain rheostat, YF-S201B flow
  sensor on an ESP32 DevKit V1) plus WiFi + backend integration layered on
  top of their existing local per-zone auto-irrigation logic (left
  unchanged/autonomous by design, not replaced by a network round-trip).
  Each zone POSTs its own reading to `/api/readings/ingest` (tagged "Zone
  1"/"Zone 2"/"Zone 3" — user needs to create matching zones in the web
  app's Garden Manager). Noted architecture mismatch: the app's Control
  page/backend model is one global pump+valve, not per-zone remote
  control — resolved by treating the website's pump toggle as a manual
  "force all zones on" override (polled via `GET /api/readings/latest`),
  layered on top of (not replacing) local soil-based logic; still blocked
  by the rain sensor either way. No tank-level sensor is wired, so
  `tankLevel` is reported as a constant placeholder (100%) — tank-low
  alerts won't fire until a real sensor is added. `SOIL_DRY_RAW`/
  `SOIL_WET_RAW` calibration constants are rough defaults, need tuning
  against the user's actual sensors (dip-test in dry soil vs. water and
  read raw `analogRead()` values). User needs to: fill in `WIFI_SSID`/
  `WIFI_PASSWORD`/`SERVER_URL` in the `.ino`, set `SIMULATOR_ENABLED=false`
  in `backend/.env`, and create "Zone 1"/"Zone 2"/"Zone 3" in Garden
  Manager before flashing.

- 2026-08-05 — Built and wired up client-side soil-photo classification
  end to end, web + mobile. Converted `soil_mobilenet_best.keras` → TF.js
  graph model (`swams-web/backend/public/models/soil-mobilenet/`), served
  via new `express.static` in `backend/src/server.js`. Added
  `frontend/src/utils/soilClassifier.js` and `swams-app/src/data/soilClassifier.js`,
  wired into a new "📷 Detect Soil from Photo" button in both
  `GardenManager.jsx` and `GardenManagerMobile.js`. Added mobile deps
  (`@tensorflow/tfjs`, `@tensorflow/tfjs-react-native`, `expo-image-picker`,
  `expo-file-system`, plus 3 inert peer deps `tfjs-react-native` requires
  at import time — `@react-native-async-storage/async-storage`,
  `expo-camera`, `react-native-fs`), a new `swams-app/metro.config.js`
  (disables `unstable_enablePackageExports`, a known `tfjs`/Metro
  incompatibility), and iOS camera/photo-library permission strings in
  `app.json`. Verified: model conversion is bit-exact vs. the original
  Keras model's predictions; backend serves the model files correctly;
  both `swams-web/frontend`'s `vite build` and `swams-app`'s Metro bundle
  (Android + iOS) succeed cleanly. **Not verified**: actual on-device/
  in-browser click-through (photo → prediction rendering) — no
  browser/device interaction available in this session; the user should
  smoke-test both before considering this fully done. Full write-up
  (including the ~2hr Python/Windows packaging saga for the model
  conversion, and a full deployment runbook for Vercel+Render+Atlas) is in
  the "In-progress initiative" section above — deployment itself is not
  yet executed, needs the user's account-creation steps.
- 2026-08-05 — Discovered a separate older prototype at
  `C:\Users\abhay\OneDrive\Desktop\SWAMS\swams_project\` (own git repo) with
  a working Flask server (`app.py`) exposing the trained soil + plant
  MobileNet models. Extracted class labels, preprocessing (`/255.0`, not
  standard mobilenet preprocess_input), and the irrigation-index formula
  from it — see "In-progress initiative" section above. Confirmed the
  `.keras` file copied into this repo's root is byte-identical to the
  prototype's. Decided on client-side TF.js inference + Vercel
  (frontend-only) + Render/Fly.io (backend) + Mongo Atlas deployment split.
  No code changes yet — planning stage.
- 2026-08-05 — Ran full local stack this session: installed all deps
  (`swams-web` root + backend + frontend), created `.env` files from
  examples, started backend+frontend via `npm run dev`, started
  `swams-app` via `npm start`/Expo. Confirmed local MongoDB persistence is
  actually working (real `_id`s returned from `/api/readings/history`).
  Updated `swams-app/.env` LAN IP to match this machine's current network.
  Documented that a real ESP32 is optional — the simulator fully exercises
  the persist+broadcast path already; ESP32 only needed for real physical
  sensor data via `POST /api/readings/ingest`.
- 2026-08-05 — Initial version of this context file created after full
  repo exploration (no code changes made in this session).
