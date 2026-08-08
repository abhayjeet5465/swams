import React, { useEffect, useState } from 'react';
import GlassCard from '../components/GlassCard';
import StatCard from '../components/StatCard';
import StatusPill from '../components/StatusPill';
import WaterGauge from '../components/WaterGauge';
import { useLiveReadingsByZone } from '../api/useLiveReadingsByZone';
import { getAiRecommendation } from '../utils/aiRecommendation';
import { api } from '../api/client';

const MODE_LABEL = { auto: 'Auto', on: 'Forced ON', off: 'Forced OFF' };

export default function Dashboard() {
  const { byZone, modes, shared, connected } = useLiveReadingsByZone();
  const [zones, setZones] = useState([]);

  useEffect(() => {
    api.getZones().then(setZones).catch(() => {});
  }, []);

  if (!shared) {
    return (
      <div className="page-wrap">
        <p style={{ color: 'var(--ink-soft)', padding: '40px 0' }}>
          {connected
            ? 'Waiting for the first reading from your device…'
            : "Couldn't reach the backend. Is it running on port 4000?"}
        </p>
      </div>
    );
  }

  // Zones come from the Garden Manager, not from whatever zone strings
  // happen to exist in the readings collection — that keeps stale zones
  // from old runs out of the UI.
  const activeZones = zones.filter((z) => byZone[z.name]);

  return (
    <div className="page-wrap">
      <div className="page-eyebrow">SMART WATER MANAGEMENT</div>
      <h1 className="page-title">Dashboard</h1>
      <p className="page-sub">
        {activeZones.length || zones.length} zones · live conditions
      </p>

      <div style={{ display: 'flex', gap: 8, margin: '18px 0 24px', flexWrap: 'wrap' }}>
        <StatusPill label="Online" inactiveLabel="Wi-Fi offline" active={shared.wifiConnected} pulse />
        <StatusPill
          label="System healthy"
          inactiveLabel="System fault"
          active={shared.systemHealth === 'good'}
        />
        <StatusPill
          label="Live"
          inactiveLabel="Reconnecting…"
          active={connected}
          activeColor="var(--blue-deep)"
          pulse
        />
        {shared._fallback && (
          <StatusPill
            label="Demo data (DB not connected)"
            active={false}
            inactiveLabel="Demo data (DB not connected)"
          />
        )}
      </div>

      {/* Temperature, humidity, rain and flow come from single shared
          sensors on the device, so they're shown once rather than
          repeated identically on every zone. */}
      <div className="section-label">Environment</div>
      <div className="stat-grid" style={{ marginBottom: 8 }}>
        <StatCard
          icon="🌡️"
          label="Temperature"
          value={shared.temperature.toFixed(1)}
          unit="°C"
          statusText="Normal"
          percent={(shared.temperature / 45) * 100}
          tone="amber"
        />
        <StatCard
          icon="💧"
          label="Humidity"
          value={shared.humidity.toFixed(0)}
          unit="%"
          statusText="Excellent"
          percent={shared.humidity}
          tone="green"
        />
        <StatCard
          icon="🌧️"
          label="Rain"
          value={shared.rain ? 'Detected' : 'Clear'}
          unit=""
          statusText={shared.rain ? 'Auto watering blocked' : 'No rain expected'}
          tone={shared.rain ? 'amber' : 'green'}
        />
        <StatCard
          icon="🌊"
          label="Flow Rate"
          value={shared.flowRate.toFixed(1)}
          unit="L/min"
          statusText={shared.flowRate > 0.1 ? 'Flowing' : 'Idle'}
          percent={(shared.flowRate / 12) * 100}
          tone="blue"
        />
      </div>

      <div className="section-label">Zones</div>
      {zones.length === 0 && (
        <GlassCard className="card" style={{ marginBottom: 8, fontSize: 13, color: 'var(--ink-soft)' }}>
          No zones yet — add them in Settings → My Garden.
        </GlassCard>
      )}

      {zones.map((zone) => {
        const reading = byZone[zone.name];
        const plant = zone.plant || null;
        const mode = modes[zone.name] || 'auto';

        if (!reading) {
          return (
            <GlassCard key={zone._id} className="card" style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>{zone.name}</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 4 }}>
                No readings yet — waiting for the device to report this zone.
              </div>
            </GlassCard>
          );
        }

        const ai = getAiRecommendation(reading, plant);

        return (
          <GlassCard key={zone._id} className="card" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <WaterGauge value={reading.soilMoisture} label="Soil" />

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: 15 }}>{zone.name}</span>
                  <StatusPill
                    label="Watering"
                    inactiveLabel="Idle"
                    active={reading.pumpOn}
                    activeColor="var(--blue-deep)"
                    pulse={reading.pumpOn}
                  />
                  {mode !== 'auto' && (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: 'var(--amber)',
                        border: '1px solid var(--amber)',
                        borderRadius: 999,
                        padding: '2px 8px',
                      }}
                    >
                      {MODE_LABEL[mode]}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 4 }}>
                  {plant ? (
                    <>
                      {plant.icon} {plant.name} · ideal {plant.idealMoistureMin}–
                      {plant.idealMoistureMax}%
                    </>
                  ) : (
                    <>No plant assigned — using a generic 55% threshold.</>
                  )}
                </div>

                {ai && (
                  <div style={{ fontSize: 12.5, lineHeight: 1.5, marginTop: 6 }}>
                    <span style={{ color: 'var(--blue-deep)', fontWeight: 700 }}>✨ AI </span>
                    {ai.explanation}
                  </div>
                )}
              </div>
            </div>
          </GlassCard>
        );
      })}
    </div>
  );
}
