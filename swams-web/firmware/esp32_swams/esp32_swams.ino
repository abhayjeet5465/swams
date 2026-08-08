#include <DHT.h>
#include <WiFi.h>
#include <WebServer.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <Preferences.h>

/* ================================================================
   SMART FARM IRRIGATION SYSTEM — ESP32 WITH WEB DASHBOARD
   Tri-State Zone Control: AUTO / FORCE ON / FORCE OFF
   Non-Blocking WiFi — 1 Second AJAX Updates

   + SYNCED WITH THE SWAMS BACKEND
   ----------------------------------------------------------------
   This device does two things at once:

   1. Hosts its own dashboard (http://<device-ip>/) — works with NO
      backend at all. Irrigation logic is fully local and autonomous,
      so a dead server / dead WiFi never stops the plants getting water.

   2. Syncs with the SWaMS backend when it can reach it:
        - PUSHES  all 3 zones in ONE batch -> POST /api/readings/ingest
        - POLLS   each zone's desired mode -> GET /api/control/zones
        - PUSHES  local mode changes       -> POST /api/control/zone
      The device POLLS rather than being called, so control keeps
      working while it sits behind NAT on a phone hotspot or mobile
      data — and identically against a backend deployed on the public
      internet.

   HTTP *AND* HTTPS are supported. Deployed hosts (Render, Railway,
   Fly.io...) serve HTTPS only and redirect plain HTTP, so talking to a
   deployed backend requires TLS. The scheme is taken from the backend
   URL, so a local "http://192.168.x.x:4000" and a deployed
   "https://xxx.onrender.com" both work with no code change.

   NOTE ON TLS: certificate validation is deliberately skipped
   (setInsecure). Pinning a CA would mean reflashing every time the
   host rotates its certificate. Traffic is still encrypted; this only
   forgoes proof of server identity, which is a reasonable trade for
   irrigation telemetry on a hobby rig.

   FLASH: adding TLS cost only ~450 bytes here (84% of the default 1.2MB
   app partition), because mbedTLS is already linked in by WiFi/
   HTTPClient. No partition-scheme change is needed. If the sketch does
   grow past 100% later, Tools -> Partition Scheme -> "Huge APP
   (3MB No OTA/1MB SPIFFS)" is the escape hatch.

   BACKEND ADDRESS: set it from the dashboard (no reflash needed).
   Saved to flash (NVS), so it survives power cycles — which matters on
   a phone hotspot where the server's IP moves around.
   ================================================================ */

/* -------- WiFi Credentials -------- */
const char* ssid     = "Abhay";
const char* password = "abhay546";

/* -------- Backend (default; editable from the dashboard) --------
   Full base URL. The scheme decides plain TCP vs TLS, so it is NOT
   optional. No trailing slash.
     deployed  : "https://swams-67tv.onrender.com"   <- current default
     local dev : "http://192.168.x.x:4000"

   Only used when nothing has been saved from the dashboard yet; once
   you Save there, the NVS value wins on every boot. To go back to a
   local backend, just type its http:// URL into the SWaMS Sync box —
   no reflash needed. */
const char* DEFAULT_BACKEND = "https://swams-67tv.onrender.com";

/* -------- Pin Definitions -------- */
#define SOIL_PIN_1   34
#define SOIL_PIN_2   35
#define SOIL_PIN_3   32
#define RAIN_PIN     33
#define RELAY_PIN_1  26
#define RELAY_PIN_2  27
#define RELAY_PIN_3  25
#define DHT_PIN      4
#define DHT_TYPE     DHT22
#define FLOW_PIN     18

/* -------- Thresholds -------- */
const int   SOIL_THRESHOLD   = 2000;
const int   RAIN_THRESHOLD   = 1500;
const float FLOW_CALIBRATION = 7.5;

/* -------- Soil raw -> percentage calibration --------
   Only used for what we REPORT to the backend (the relay logic keeps
   using raw SOIL_THRESHOLD above). SWaMS's AI Smart Mode compares this
   percentage against each plant's ideal moisture range, so a bad
   calibration here produces confidently wrong watering advice.

   CALIBRATE THESE: hold a sensor in open air / bone-dry soil and read
   the raw value from Serial -> that's SOIL_DRY_RAW. Dip it in a glass
   of water -> that's SOIL_WET_RAW. Observed dry readings on this rig
   were ~3990-4079, hence 4095 rather than the usual 3000 default. */
const int SOIL_DRY_RAW = 4095;   // reads HIGH when dry
const int SOIL_WET_RAW = 1500;   // reads LOW when wet  <-- verify with a water dip

/* -------- Backend sync intervals -------- */
const unsigned long PUSH_INTERVAL_MS = 5000;  // send readings + receive modes

// Fallback only — the push response already carries the zone modes, so
// this rarely does anything. Kept infrequent because each extra HTTPS
// request means another TLS handshake, and two overlapping handshakes
// is exactly what broke mode syncing before.
const unsigned long POLL_INTERVAL_MS = 60000;

// A TLS handshake to a cloud host takes ~1-3s on an ESP32, so the old 2s
// budget would time out on nearly every HTTPS request. Long enough to
// succeed, still bounded so a dead backend can't wedge the loop.
const uint16_t      HTTP_TIMEOUT_MS    = 10000;
const uint16_t      HTTP_CONNECT_MS    = 6000;

const char* ZONE_NAMES[3] = { "Zone 1", "Zone 2", "Zone 3" };

/* -------- Zone Control Modes -------- */
#define MODE_AUTO      0
#define MODE_FORCE_ON  1
#define MODE_FORCE_OFF 2

int zoneMode1 = MODE_AUTO;
int zoneMode2 = MODE_AUTO;
int zoneMode3 = MODE_AUTO;

/* -------- Flow Sensor Globals -------- */
volatile unsigned long pulseCount   = 0;
float                  flowRateLPM  = 0.0;
float                  totalLitres  = 0.0;
unsigned long          lastFlowTime = 0;

/* -------- WiFi / backend status -------- */
bool   wifiConnected  = false;
bool   backendOnline  = false;   // last sync attempt succeeded
String backendHost    = "";      // full base URL ("http://ip:port" or
                                 // "https://host"), loaded from NVS

/* -------- Timers -------- */
unsigned long lastControlTime = 0;
unsigned long lastPrintTime   = 0;
unsigned long lastPushTime    = 0;
unsigned long lastPollTime    = 0;

/* -------- Objects -------- */
DHT         dht(DHT_PIN, DHT_TYPE);
WebServer   server(80);
Preferences prefs;

/* ================================================================
   STRUCT — declared before any function that returns it.
   (Arduino auto-generates prototypes at the top of the file, so a
    struct defined lower down causes:
    "'SensorData' does not name a type")
   ================================================================ */
struct SensorData {
  int   soil1, soil2, soil3;
  int   rainValue;
  bool  isRaining;
  float temp, hum;
  bool  relay1On, relay2On, relay3On;
};

/* -------- Forward Declarations -------- */
SensorData readAndControl();
void       setRelay(int pin, bool turnOn);
void       calculateFlow();
bool       decideRelay(int mode, bool isRaining, int soil);
int        httpRequest(const char* method, const String& path, const String& body, String* out);
void       pushReadings();
void       pollZoneModes();
void       applyZoneModes(const String& body);
void       pushZoneMode(int zoneIndex, int mode);
int        soilToPercent(int raw);
const char* modeToString(int mode);
int        stringToMode(const char* s);
int*       zoneModePtr(int zoneIndex);

/* ================================================================
   ISR — Flow Sensor Pulse Counter
   ================================================================ */
void IRAM_ATTR flowPulseISR() {
  pulseCount++;
}

/* ================================================================
   HELPER — Active LOW Relay Control
   ================================================================ */
void setRelay(int pin, bool turnOn) {
  digitalWrite(pin, turnOn ? LOW : HIGH);
}

/* ================================================================
   HELPER — Flow Rate Calculation
   ================================================================ */
void calculateFlow() {
  unsigned long now     = millis();
  unsigned long elapsed = now - lastFlowTime;
  if (elapsed >= 1000) {
    noInterrupts();
    unsigned long pulses = pulseCount;
    pulseCount = 0;
    interrupts();
    flowRateLPM  = ((float)pulses / FLOW_CALIBRATION) * (60000.0 / elapsed);
    totalLitres += flowRateLPM * ((float)elapsed / 60000.0);
    lastFlowTime = now;
  }
}

/* ================================================================
   HELPER — Decide Relay State From Mode
   FORCE ON  -> always on  (ignores rain; see note below)
   FORCE OFF -> always off
   AUTO      -> on only if dry soil and no rain
   ================================================================ */
bool decideRelay(int mode, bool isRaining, int soil) {
  if (mode == MODE_FORCE_ON)  return true;
  if (mode == MODE_FORCE_OFF) return false;
  return (!isRaining && soil > SOIL_THRESHOLD);
}

/* ================================================================
   HELPERS — mode <-> string, zone mode pointer
   ================================================================ */
const char* modeToString(int mode) {
  if (mode == MODE_FORCE_ON)  return "on";
  if (mode == MODE_FORCE_OFF) return "off";
  return "auto";
}

int stringToMode(const char* s) {
  if (!s) return MODE_AUTO;
  if (strcmp(s, "on")  == 0) return MODE_FORCE_ON;
  if (strcmp(s, "off") == 0) return MODE_FORCE_OFF;
  return MODE_AUTO;
}

int* zoneModePtr(int zoneIndex) {
  if (zoneIndex == 0) return &zoneMode1;
  if (zoneIndex == 1) return &zoneMode2;
  return &zoneMode3;
}

/* Raw ADC -> 0-100% moisture. Sensors read HIGH when dry. */
int soilToPercent(int raw) {
  float pct = 100.0 - ((float)(raw - SOIL_WET_RAW) / (float)(SOIL_DRY_RAW - SOIL_WET_RAW)) * 100.0;
  return (int)constrain(pct, 0, 100);
}

/* ================================================================
   HELPER — Read Sensors & Control Relays
   ================================================================ */
SensorData readAndControl() {
  SensorData d;
  d.soil1     = analogRead(SOIL_PIN_1);
  d.soil2     = analogRead(SOIL_PIN_2);
  d.soil3     = analogRead(SOIL_PIN_3);
  d.rainValue = analogRead(RAIN_PIN);
  d.isRaining = (d.rainValue < RAIN_THRESHOLD);
  d.temp      = dht.readTemperature();
  d.hum       = dht.readHumidity();

  d.relay1On  = decideRelay(zoneMode1, d.isRaining, d.soil1);
  d.relay2On  = decideRelay(zoneMode2, d.isRaining, d.soil2);
  d.relay3On  = decideRelay(zoneMode3, d.isRaining, d.soil3);

  setRelay(RELAY_PIN_1, d.relay1On);
  setRelay(RELAY_PIN_2, d.relay2On);
  setRelay(RELAY_PIN_3, d.relay3On);

  lastControlTime = millis();
  return d;
}

/* ================================================================
   BACKEND — One HTTP(S) request
   Picks plain TCP or TLS from the backend URL's scheme, so the same
   code path serves a LAN backend and a deployed HTTPS one.

   `method` is "GET" or "POST". Response body (if wanted) goes to `out`.
   Returns the HTTP status code, or a negative HTTPClient error.
   ================================================================ */
int httpRequest(const char* method, const String& path, const String& body, String* out) {
  if (!wifiConnected || backendHost.length() == 0) return -100;

  const bool useTLS = backendHost.startsWith("https://");
  const String url  = backendHost + path;

  // Both are declared here so whichever one is used outlives the request;
  // HTTPClient keeps a reference to the client for the duration.
  WiFiClient       plain;
  WiFiClientSecure secure;
  HTTPClient       http;

  if (useTLS) {
    // No CA pinning: a pinned cert would need a reflash every time the
    // host rotates it. Traffic is still encrypted.
    secure.setInsecure();
    secure.setTimeout(HTTP_TIMEOUT_MS / 1000);
    if (!http.begin(secure, url)) return -101;
  } else {
    if (!http.begin(plain, url)) return -101;
  }

  http.setTimeout(HTTP_TIMEOUT_MS);
  http.setConnectTimeout(HTTP_CONNECT_MS);
  // Deployed hosts commonly 301 http->https; follow it rather than fail.
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);

  int code;
  if (strcmp(method, "POST") == 0) {
    http.addHeader("Content-Type", "application/json");
    code = http.POST(body);
  } else {
    code = http.GET();
  }

  if (out && code > 0) *out = http.getString();
  http.end();
  return code;
}

/* ================================================================
   BACKEND — Push all three zones in ONE batched request
   The rig has 3 soil sensors + 3 relays, but only ONE DHT22, rain
   sensor and flow meter — so the shared values repeat on each zone's
   reading and only soil/relay differ.

   Batching matters over HTTPS: three separate POSTs would mean three
   TLS handshakes every 5s, which is genuinely expensive on an ESP32.
   ================================================================ */
void pushReadings() {
  if (!wifiConnected || backendHost.length() == 0) return;

  SensorData d = readAndControl();
  bool dhtValid = !(isnan(d.temp) || isnan(d.hum));

  int  soils[3]  = { d.soil1, d.soil2, d.soil3 };
  bool relays[3] = { d.relay1On, d.relay2On, d.relay3On };

  JsonDocument doc;
  JsonArray arr = doc.to<JsonArray>();

  for (int i = 0; i < 3; i++) {
    JsonObject o = arr.add<JsonObject>();
    o["soilMoisture"]  = soilToPercent(soils[i]);
    o["temperature"]   = dhtValid ? d.temp : 25.0;
    o["humidity"]      = dhtValid ? d.hum  : 50.0;
    o["rain"]          = d.isRaining;
    o["flowRate"]      = flowRateLPM;   // one shared meter, not per-zone
    o["pumpOn"]        = relays[i];
    o["valveOpen"]     = relays[i];
    o["wifiConnected"] = true;
    o["systemHealth"]  = dhtValid ? "good" : "warning";
    o["zone"]          = ZONE_NAMES[i];
    // tankLevel intentionally omitted — no water-level sensor on this rig.
    // The backend defaults it rather than us inventing a number.
  }

  String payload;
  serializeJson(doc, payload);

  String response;
  int code = httpRequest("POST", "/api/readings/ingest", payload, &response);
  backendOnline = (code == 201 || code == 200);

  if (!backendOnline) {
    Serial.printf("  [push] batch failed (%d)  heap=%u\n", code, ESP.getFreeHeap());
    return;
  }

  // The response carries the current zone modes, so this one request does
  // both jobs: report sensors AND fetch control state. Doing it in two
  // requests meant two TLS handshakes per cycle, and the second one was
  // failing on-device even though the first succeeded.
  applyZoneModes(response);
}

/* ================================================================
   BACKEND — Apply zone modes from a JSON body
   Accepts either a bare array (GET /api/control/zones) or an object
   with a "zones" array (the ingest response).
   ================================================================ */
void applyZoneModes(const String& body) {
  if (body.length() == 0) return;

  JsonDocument doc;
  if (deserializeJson(doc, body) != DeserializationError::Ok) return;

  JsonArray zones = doc.is<JsonArray>() ? doc.as<JsonArray>() : doc["zones"].as<JsonArray>();
  if (zones.isNull()) return;

  for (JsonObject z : zones) {
    const char* name = z["name"];
    const char* mode = z["mode"];
    if (!name || !mode) continue;
    for (int i = 0; i < 3; i++) {
      if (strcmp(name, ZONE_NAMES[i]) == 0) *zoneModePtr(i) = stringToMode(mode);
    }
  }
}

/* ================================================================
   BACKEND — Poll each zone's desired mode (FALLBACK ONLY)
   Normally unnecessary: pushReadings() already gets the modes back in
   its own response. This exists for the case where the device has not
   pushed recently, and runs rarely so it can't add TLS pressure.
   ================================================================ */
void pollZoneModes() {
  if (!wifiConnected || backendHost.length() == 0) return;

  String body;
  int code = httpRequest("GET", "/api/control/zones", "", &body);

  if (code == 200) {
    applyZoneModes(body);
    backendOnline = true;
  } else {
    Serial.printf("  [poll] failed (%d)  heap=%u\n", code, ESP.getFreeHeap());
  }
}

/* ================================================================
   BACKEND — Push a locally-made mode change straight up
   Without this, tapping a button on THIS dashboard would be silently
   reverted by the next poll (the backend would still hold the old
   value). Pushing immediately makes both sides converge.
   ================================================================ */
void pushZoneMode(int zoneIndex, int mode) {
  if (!wifiConnected || backendHost.length() == 0) return;

  JsonDocument doc;
  doc["zone"] = ZONE_NAMES[zoneIndex];
  doc["mode"] = modeToString(mode);

  String payload;
  serializeJson(doc, payload);

  int code = httpRequest("POST", "/api/control/zone", payload, nullptr);
  backendOnline = (code == 200);
  if (code != 200) Serial.printf("  [mode push] %s failed (%d)\n", ZONE_NAMES[zoneIndex], code);
}

/* ================================================================
   WEB HANDLER — Main Dashboard Page
   ================================================================ */
void handleRoot() {
  String html = R"rawhtml(
<!DOCTYPE html>
<html>
<head>
  <title>Smart Farm Dashboard</title>
  <meta name='viewport' content='width=device-width, initial-scale=1'>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Arial, sans-serif;
      background: #1a1a2e;
      color: white;
      text-align: center;
      padding: 20px;
    }
    h1 { color: #00d4aa; margin-bottom: 5px; font-size: 26px; }
    h2 { color: #00d4aa; margin: 20px 0 10px; font-size: 18px; }
    .subtitle { color: #aaa; font-size: 13px; margin-bottom: 20px; }
    .dot {
      display: inline-block; width: 9px; height: 9px;
      border-radius: 50%; background: #00ff88;
      margin-right: 6px; animation: blink 1s infinite;
    }
    @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.2} }
    .grid {
      display: flex; flex-wrap: wrap;
      justify-content: center; gap: 15px; margin: 10px 0;
    }
    .card {
      background: #16213e; border-radius: 14px;
      padding: 20px; min-width: 175px;
    }
    .card h3 { color: #00d4aa; font-size: 13px; margin-bottom: 10px; }
    .val  { font-size: 28px; font-weight: bold; }
    .ON   { color: #00ff88; }
    .OFF  { color: #ff4444; }
    .RAIN { color: #00aaff; }
    .sub  { font-size: 12px; color: #888; margin-top: 6px; }
    .btn {
      padding: 10px; border: none; border-radius: 8px;
      cursor: pointer; font-size: 13px; font-weight: bold;
      margin: 4px 0; width: 100%;
      transition: opacity 0.2s;
    }
    .btn:active { opacity: 0.7; }
    .btn-on   { background: #00ff88; color: #000; }
    .btn-off  { background: #ff4444; color: #fff; }
    .btn-auto { background: #0f3460; color: #fff; }
    .active   { outline: 3px solid #ffd700; }
    .warn {
      background: #c0392b; padding: 12px;
      border-radius: 10px; margin-bottom: 15px;
      font-size: 14px; font-weight: bold;
      display: none;
    }
    .footer { margin-top: 30px; color: #444; font-size: 11px; }
    .badge {
      display: inline-block; padding: 3px 10px;
      border-radius: 20px; font-size: 11px;
      background: #0f3460; margin-top: 5px;
    }
    .sync {
      margin-top: 22px; background: #16213e;
      border-radius: 12px; padding: 14px;
      display: inline-block; font-size: 12px;
    }
    .sync input {
      background: #0f3460; border: 1px solid #24406b;
      color: #fff; padding: 7px 10px; border-radius: 6px;
      font-size: 12px; width: 165px;
    }
    .sync button {
      background: #00d4aa; color: #000; border: none;
      padding: 7px 14px; border-radius: 6px;
      font-weight: bold; cursor: pointer; font-size: 12px;
    }
    .pill { padding: 2px 9px; border-radius: 20px; font-size: 11px; }
    .up   { background: #0d4d33; color: #00ff88; }
    .down { background: #4d1616; color: #ff6b6b; }
  </style>
</head>
<body>

  <h1>&#127807; Smart Farm Irrigation</h1>
  <p class='subtitle'><span class='dot'></span>Live updates every second</p>

  <div class='warn' id='warn'>&#9928; RAIN DETECTED — Auto irrigation BLOCKED</div>

  <!-- Top sensor cards -->
  <div class='grid'>
    <div class='card'>
      <h3>&#127777; Temperature</h3>
      <div class='val ON' id='temp'>--</div>
      <div class='sub'>Celsius</div>
    </div>
    <div class='card'>
      <h3>&#128167; Humidity</h3>
      <div class='val ON' id='hum'>--</div>
      <div class='sub'>Percent</div>
    </div>
    <div class='card'>
      <h3>&#127783; Rainfall</h3>
      <div class='val' id='rain'>--</div>
      <div class='sub' id='rainval'>-- / 4095</div>
    </div>
    <div class='card'>
      <h3>&#128704; Flow Rate</h3>
      <div class='val ON' id='flow'>--</div>
      <div class='sub' id='total'>Total: -- L</div>
    </div>
  </div>

  <!-- Zone cards -->
  <h2>Irrigation Zones</h2>
  <div class='grid'>

    <div class='card'>
      <h3>&#127807; Zone 1</h3>
      <div class='sub' id='soil1'>Soil: --</div>
      <div class='val' id='r1'>--</div>
      <div class='badge' id='r1reason'>--</div>
      <button class='btn btn-on'   id='b1on'   onclick="ctrl(1,'on')">&#9654; Force ON</button>
      <button class='btn btn-off'  id='b1off'  onclick="ctrl(1,'off')">&#9632; Force OFF</button>
      <button class='btn btn-auto' id='b1auto' onclick="ctrl(1,'auto')">&#8635; Auto</button>
    </div>

    <div class='card'>
      <h3>&#127807; Zone 2</h3>
      <div class='sub' id='soil2'>Soil: --</div>
      <div class='val' id='r2'>--</div>
      <div class='badge' id='r2reason'>--</div>
      <button class='btn btn-on'   id='b2on'   onclick="ctrl(2,'on')">&#9654; Force ON</button>
      <button class='btn btn-off'  id='b2off'  onclick="ctrl(2,'off')">&#9632; Force OFF</button>
      <button class='btn btn-auto' id='b2auto' onclick="ctrl(2,'auto')">&#8635; Auto</button>
    </div>

    <div class='card'>
      <h3>&#127807; Zone 3</h3>
      <div class='sub' id='soil3'>Soil: --</div>
      <div class='val' id='r3'>--</div>
      <div class='badge' id='r3reason'>--</div>
      <button class='btn btn-on'   id='b3on'   onclick="ctrl(3,'on')">&#9654; Force ON</button>
      <button class='btn btn-off'  id='b3off'  onclick="ctrl(3,'off')">&#9632; Force OFF</button>
      <button class='btn btn-auto' id='b3auto' onclick="ctrl(3,'auto')">&#8635; Auto</button>
    </div>

  </div>

  <!-- SWaMS backend sync -->
  <div class='sync'>
    <div style='color:#00d4aa;font-weight:bold;margin-bottom:8px'>
      SWaMS Sync &nbsp;<span class='pill' id='syncpill'>--</span>
    </div>
    <input id='backend' placeholder='https://your-app.onrender.com'>
    <button onclick='saveBackend()'>Save</button>
    <div class='sub' id='synchint'>Backend URL &mdash; saved to flash</div>
  </div>

  <div class='footer' id='footer'>Smart Farm ESP32</div>

<script>
  var backendTouched = false;
  document.getElementById('backend').addEventListener('input', function(){ backendTouched = true; });

  function ctrl(zone, action) {
    fetch('/zone' + zone + action)
      .then(() => fetchData())
      .catch(console.error);
  }

  function saveBackend() {
    var v = document.getElementById('backend').value.trim();
    fetch('/setbackend?host=' + encodeURIComponent(v))
      .then(() => { backendTouched = false; fetchData(); })
      .catch(console.error);
  }

  function reason(relay, rain, mode) {
    if (mode == 1) return 'Forced ON';
    if (mode == 2) return 'Forced OFF';
    if (rain)      return 'Rain Blocked';
    return relay ? 'Soil Dry' : 'Soil Moist';
  }

  function highlight(zone, mode) {
    document.getElementById('b' + zone + 'on').className =
      'btn btn-on'   + (mode == 1 ? ' active' : '');
    document.getElementById('b' + zone + 'off').className =
      'btn btn-off'  + (mode == 2 ? ' active' : '');
    document.getElementById('b' + zone + 'auto').className =
      'btn btn-auto' + (mode == 0 ? ' active' : '');
  }

  function updateZone(zone, soil, relay, mode, raining) {
    document.getElementById('soil' + zone).innerHTML = 'Soil: ' + soil + ' / 4095';
    var el = document.getElementById('r' + zone);
    el.innerHTML = relay ? 'ON' : 'OFF';
    el.className = 'val ' + (relay ? 'ON' : 'OFF');
    document.getElementById('r' + zone + 'reason').innerHTML =
      reason(relay, raining, mode);
    highlight(zone, mode);
  }

  function fetchData() {
    fetch('/data')
      .then(r => r.json())
      .then(d => {

        document.getElementById('temp').innerHTML    = d.temp + ' C';
        document.getElementById('hum').innerHTML     = d.hum  + ' %';
        document.getElementById('flow').innerHTML    = d.flow + ' L/m';
        document.getElementById('total').innerHTML   = 'Total: ' + d.total + ' L';
        document.getElementById('rainval').innerHTML = d.rainval + ' / 4095';

        var rainEl = document.getElementById('rain');
        rainEl.innerHTML = d.raining ? 'RAIN' : 'DRY';
        rainEl.className = 'val ' + (d.raining ? 'RAIN' : 'ON');

        document.getElementById('warn').style.display = d.raining ? 'block' : 'none';

        updateZone(1, d.soil1, d.r1, d.m1, d.raining);
        updateZone(2, d.soil2, d.r2, d.m2, d.raining);
        updateZone(3, d.soil3, d.r3, d.m3, d.raining);

        // Don't clobber what the user is currently typing.
        if (!backendTouched) document.getElementById('backend').value = d.backend;
        var pill = document.getElementById('syncpill');
        pill.innerHTML  = d.backend ? (d.synced ? 'Connected' : 'Unreachable') : 'Not set';
        pill.className  = 'pill ' + (d.synced ? 'up' : 'down');
        document.getElementById('synchint').innerHTML =
          d.backend ? ('Soil reported as ' + d.soilpct1 + '% / ' + d.soilpct2 + '% / ' + d.soilpct3 + '%')
                    : 'Backend URL &mdash; saved to flash';

        document.getElementById('footer').innerHTML =
          'Smart Farm ESP32 &nbsp;|&nbsp; ' + d.ip +
          ' &nbsp;|&nbsp; Uptime: ' + d.uptime + 's';
      })
      .catch(console.error);
  }

  fetchData();
  setInterval(fetchData, 1000);
</script>
</body>
</html>)rawhtml";

  server.send(200, "text/html", html);
}

/* ================================================================
   WEB HANDLER — JSON Data Endpoint (polled every second)
   ================================================================ */
void handleData() {
  SensorData d = readAndControl();

  String json = "{";
  json += "\"temp\":"    + (isnan(d.temp) ? String("0") : String(d.temp, 1)) + ",";
  json += "\"hum\":"     + (isnan(d.hum)  ? String("0") : String(d.hum,  1)) + ",";
  json += "\"raining\":" + String(d.isRaining ? "true" : "false") + ",";
  json += "\"rainval\":" + String(d.rainValue) + ",";
  json += "\"flow\":"    + String(flowRateLPM, 2) + ",";
  json += "\"total\":"   + String(totalLitres, 2) + ",";
  json += "\"soil1\":"   + String(d.soil1) + ",";
  json += "\"soil2\":"   + String(d.soil2) + ",";
  json += "\"soil3\":"   + String(d.soil3) + ",";
  json += "\"soilpct1\":" + String(soilToPercent(d.soil1)) + ",";
  json += "\"soilpct2\":" + String(soilToPercent(d.soil2)) + ",";
  json += "\"soilpct3\":" + String(soilToPercent(d.soil3)) + ",";
  json += "\"r1\":"      + String(d.relay1On ? "true" : "false") + ",";
  json += "\"r2\":"      + String(d.relay2On ? "true" : "false") + ",";
  json += "\"r3\":"      + String(d.relay3On ? "true" : "false") + ",";
  json += "\"m1\":"      + String(zoneMode1) + ",";
  json += "\"m2\":"      + String(zoneMode2) + ",";
  json += "\"m3\":"      + String(zoneMode3) + ",";
  json += "\"backend\":\"" + backendHost + "\",";
  json += "\"synced\":"  + String(backendOnline ? "true" : "false") + ",";
  json += "\"ip\":\""    + WiFi.localIP().toString() + "\",";
  json += "\"uptime\":"  + String(millis() / 1000);
  json += "}";

  server.send(200, "application/json", json);
}

/* ================================================================
   WEB HANDLER — Set the backend host (persisted to flash)
   ================================================================ */
void handleSetBackend() {
  String host = server.arg("host");
  host.trim();

  // Accept "1.2.3.4:4000" as shorthand and normalise it — otherwise the
  // scheme check in httpRequest() has nothing to go on. Deployed hosts
  // must be entered with https:// explicitly.
  if (host.length() && !host.startsWith("http://") && !host.startsWith("https://")) {
    host = "http://" + host;
  }
  while (host.endsWith("/")) host.remove(host.length() - 1);

  backendHost = host;

  prefs.begin("swams", false);
  prefs.putString("backend", backendHost);
  prefs.end();

  backendOnline = false;      // force a fresh sync attempt
  lastPushTime  = 0;
  lastPollTime  = 0;

  Serial.println("Backend set to: " + (backendHost.length() ? backendHost : String("(none)")));
  server.send(200, "text/plain", "OK");
}

/* ================================================================
   WEB HANDLERS — Zone Mode Routes
   Each applies the mode locally first (so the relay reacts instantly
   even with no backend), then pushes it up so the SWaMS app agrees.
   ================================================================ */
void setZoneMode(int zoneIndex, int mode) {
  *zoneModePtr(zoneIndex) = mode;
  readAndControl();
  pushZoneMode(zoneIndex, mode);
  server.send(200, "text/plain", "OK");
}

void handleZone1On()   { setZoneMode(0, MODE_FORCE_ON);  }
void handleZone1Off()  { setZoneMode(0, MODE_FORCE_OFF); }
void handleZone1Auto() { setZoneMode(0, MODE_AUTO);      }

void handleZone2On()   { setZoneMode(1, MODE_FORCE_ON);  }
void handleZone2Off()  { setZoneMode(1, MODE_FORCE_OFF); }
void handleZone2Auto() { setZoneMode(1, MODE_AUTO);      }

void handleZone3On()   { setZoneMode(2, MODE_FORCE_ON);  }
void handleZone3Off()  { setZoneMode(2, MODE_FORCE_OFF); }
void handleZone3Auto() { setZoneMode(2, MODE_AUTO);      }

/* ================================================================
   SETUP
   ================================================================ */
void setup() {
  Serial.begin(115200);
  delay(500);

  /* -------- Relays -------- */
  pinMode(RELAY_PIN_1, OUTPUT); setRelay(RELAY_PIN_1, false);
  pinMode(RELAY_PIN_2, OUTPUT); setRelay(RELAY_PIN_2, false);
  pinMode(RELAY_PIN_3, OUTPUT); setRelay(RELAY_PIN_3, false);

  /* -------- Flow Sensor -------- */
  pinMode(FLOW_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(FLOW_PIN), flowPulseISR, FALLING);
  lastFlowTime = millis();

  /* -------- DHT22 -------- */
  dht.begin();

  /* -------- Backend host from flash (falls back to the default) -------- */
  prefs.begin("swams", true);
  backendHost = prefs.getString("backend", DEFAULT_BACKEND);
  prefs.end();

  Serial.println("================================================");
  Serial.println("   Smart Farm Irrigation System — STARTING     ");
  Serial.println("================================================");
  Serial.println("Backend: " + (backendHost.length() ? backendHost : String("(not set)")));

  /* -------- WiFi — 10s Timeout -------- */
  Serial.print("Connecting to: ");
  Serial.println(ssid);
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    wifiConnected = true;
    Serial.println("\n*** WiFi Connected! ***");
    Serial.print("Dashboard: http://");
    Serial.println(WiFi.localIP());

    server.on("/",           handleRoot);
    server.on("/data",       handleData);
    server.on("/setbackend", handleSetBackend);

    server.on("/zone1on",   handleZone1On);
    server.on("/zone1off",  handleZone1Off);
    server.on("/zone1auto", handleZone1Auto);

    server.on("/zone2on",   handleZone2On);
    server.on("/zone2off",  handleZone2Off);
    server.on("/zone2auto", handleZone2Auto);

    server.on("/zone3on",   handleZone3On);
    server.on("/zone3off",  handleZone3Off);
    server.on("/zone3auto", handleZone3Auto);

    server.begin();
    Serial.println("Web dashboard running!");
  } else {
    wifiConnected = false;
    Serial.println("\n*** WiFi FAILED — Running offline ***");
    Serial.println("*** Irrigation logic still active! ***");
  }

  Serial.println("================================================");
}

/* ================================================================
   MAIN LOOP — fully non-blocking
   ================================================================ */
void loop() {

  calculateFlow();

  if (wifiConnected) {
    server.handleClient();
  }

  unsigned long now = millis();

  /* -------- Backend sync (short HTTP timeouts keep this cheap) -------- */
  if (wifiConnected && now - lastPollTime >= POLL_INTERVAL_MS) {
    lastPollTime = now;
    pollZoneModes();
  }

  if (wifiConnected && now - lastPushTime >= PUSH_INTERVAL_MS) {
    lastPushTime = now;
    pushReadings();
  }

  /* Safety net: keep relays controlled even if nobody has the
     dashboard open. readAndControl() refreshes lastControlTime, so
     this only fires when /data hasn't been polled for 2 seconds. */
  if (now - lastControlTime >= 2000) {
    readAndControl();
  }

  /* Serial status print every 2s (offline mode only) */
  if (!wifiConnected && (now - lastPrintTime >= 2000)) {
    lastPrintTime = now;
    SensorData d = readAndControl();

    Serial.println("\n================================================");
    Serial.print("  Temp: ");    Serial.print(d.temp, 1);
    Serial.print(" C  | Hum: "); Serial.print(d.hum, 1); Serial.println(" %");
    Serial.print("  Rain: ");    Serial.print(d.rainValue);
    Serial.println(d.isRaining ? " -> RAIN — Blocked" : " -> No Rain");
    Serial.println("------------------------------------------------");
    Serial.print("  Zone1 Soil:"); Serial.print(d.soil1);
    Serial.print("  Mode:");       Serial.print(zoneMode1);
    Serial.print("  Relay:");      Serial.println(d.relay1On ? "ON" : "OFF");
    Serial.print("  Zone2 Soil:"); Serial.print(d.soil2);
    Serial.print("  Mode:");       Serial.print(zoneMode2);
    Serial.print("  Relay:");      Serial.println(d.relay2On ? "ON" : "OFF");
    Serial.print("  Zone3 Soil:"); Serial.print(d.soil3);
    Serial.print("  Mode:");       Serial.print(zoneMode3);
    Serial.print("  Relay:");      Serial.println(d.relay3On ? "ON" : "OFF");
    Serial.println("------------------------------------------------");
    Serial.print("  Flow: ");         Serial.print(flowRateLPM, 2);
    Serial.print(" L/min | Total: "); Serial.print(totalLitres, 2);
    Serial.println(" L");
    Serial.println("================================================");
  }
}
