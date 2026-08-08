# SWaMS Mobile App — Liquid Glass, Real-Time (v3)

A working Expo/React Native app for Dashboard and Pump Control, in the
liquid-glass style, now connected to the **same backend** as the website
(`../swams-web/backend`) over WebSocket — so the mobile app and the
website always show identical, live data. No more separate local mock
data; both are windows onto the same real (or simulated) sensor feed.

Built on **Expo SDK 54**, pinned to match Expo Go v54.0.8.

## Before you run it: point the app at your backend

Expo Go on a physical phone can't reach your computer's `localhost` — that
means the phone itself, not your computer. You need your computer's LAN
IP address, with the phone on the same WiFi network.

```bash
cp .env.example .env
```

Then edit `.env` and set `EXPO_PUBLIC_API_URL` to your computer's LAN IP,
e.g. `http://192.168.1.100:4000`. Find your LAN IP:
- macOS/Linux: `ifconfig | grep "inet "`
- Windows: `ipconfig` → look for "IPv4 Address"

Make sure the backend is actually running first — see
`../swams-web/README.md` (`npm run install:all && npm run dev` from the
`swams-web/` root starts it on port 4000).

## Run it

### ⚠️ If you see "Incompatible React versions"

`package.json` pins `react` and `react-dom` to the **exact** version
(`19.1.0`, no `^`) that `react-native@0.81.5`'s internal renderer was
built against — not a range. If you ever run `npm install <package>`
without `npm install --save-exact`, or manually loosen these back to
`^19.1.0`, npm can resolve a newer patch (e.g. `19.2.7`) that doesn't
match, causing:

```
ERROR [Error: Incompatible React versions: The "react" and
"react-native-renderer" packages must have the exact same version.
```

Fix: delete `node_modules` and `package-lock.json`, make sure
`package.json` has exact (no `^`) versions for `react`, `react-dom`, and
`react-native`, then `npm install` again. Only bump these via
`npx expo install <package>` (or by checking
`node_modules/expo/bundledNativeModules.json` for the exact version your
SDK expects) — never a bare `npm install react@latest`.

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go**. If you see live-updating numbers that
match what's on the website at the same moment, it's wired up correctly.

If Expo Go ever reports an SDK mismatch again, either downgrade Expo Go
back to SDK 54, or run `npx expo install expo@latest && npx expo install
--fix` to bump this project to whatever's current.

## Run it as a website / PWA

```bash
npx expo start --web
npx expo export -p web      # production build → ./dist
```

## What changed from the previous version

- `src/data/sensorService.js` no longer generates its own fake data. It
  connects to the backend via `socket.io-client`, listens for the same
  `reading` event the website listens for, and calls the same REST control
  endpoints (`/api/control/pump`, `/valve`, `/emergency-stop`).
- `getAiRecommendation()` is now a client-side mirror of the backend's rule
  engine (identical logic, kept in sync manually) so the AI banner updates
  instantly with each pushed reading instead of a separate poll.
- Dashboard now shows a "Live" status pill reflecting actual WebSocket
  connection state, matching the website.
- Dashboard also shows a "My Garden" card with the plant assigned to the
  current zone (name, care description, ideal moisture range) fetched from
  `GET /api/zones`, and `getAiRecommendation()` uses that plant's real
  range instead of a flat threshold. Assignment — including adding your
  own custom plants — is managed from the website
  (`Settings → My Garden`); this app reads it, doesn't edit it yet.

## Liquid-glass design system (unchanged from v2)

- `GlassBackground` — SVG radial-gradient glow backdrop
- `GlassCard` — frosted glass surface (real blur via `expo-blur` on
  iOS/Android, translucent fallback on web)
- `WaterGauge` — circular gauge, green→blue fill, Fraunces numerals
- `SensorCard` — glass stat tile with icon chip, value, status, progress track
- `StatusPill` — pulsing dot for live/online states
- Colors/type in `src/theme/theme.js` — green `#1f8a5f` + blue `#1f7ab0`,
  Fraunces headings, Manrope body

## PWA setup (unchanged)

`public/manifest.json`, `public/sw.js`, custom `public/index.html` — see
`app.json`'s `web` section. Regenerate `icon-192.png` / `icon-512.png` /
`favicon.png` from `assets/icon.png` if you change the app icon.

## Connecting your real ESP32

The ESP32 doesn't talk to this app directly — it talks to the shared
backend (see `../swams-web/README.md` and
`../swams-web/firmware/esp32_swams/esp32_swams.ino`). Once it's POSTing
real readings to `/api/readings/ingest`, both this app and the website
pick them up automatically over the same WebSocket — no mobile app code
changes needed.

## Now at full feature parity with the website

All four screens exist and match the website's functionality:

- **Dashboard** — live sensors, AI Smart Mode, My Garden card, pull-to-refresh
- **Control** — pump/valve, modes, manual watering, emergency stop
- **Analytics** — usage summary cards + soil moisture/temperature trend
  charts (`src/components/MiniLineChart.js` — a small dependency-free SVG
  chart, not a heavy charting library), range picker, pull-to-refresh
- **Settings** — dark mode, units, moisture threshold slider, holiday
  mode, rain delay, notifications, **and full My Garden management**
  (`src/components/GardenManagerMobile.js`) — create/delete zones, add
  your own custom plants with a slider-based moisture-range picker, same
  as the website

**Native-specific touches that go beyond the website:**
- Plant assignment uses a searchable bottom-sheet picker
  (`src/components/PlantPickerModal.js`) instead of a raw dropdown —
  shows each plant's water need and moisture range right in the list
- Haptic feedback (`src/utils/haptics.js`, `expo-haptics`) on toggles and
  selections
- Pull-to-refresh on Dashboard and Analytics
- Native slider (`@react-native-community/slider`) for moisture thresholds

Garden/plant management works from *either* app now — add a custom plant
or reassign a zone from your phone, and it shows up on the website
immediately (and vice versa), since both read from the same MongoDB via
the same backend.

## Not yet built

Scheduling, Device management (multi-ESP32), Notifications (push), and
Auth aren't in this pass.

## Stack

Expo (React Native + react-native-web) · socket.io-client ·
react-native-svg · expo-blur · React Navigation (bottom tabs) ·
`@expo-google-fonts` for Manrope / Fraunces
