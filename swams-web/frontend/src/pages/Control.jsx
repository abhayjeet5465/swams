import React, { useEffect, useState } from 'react';
import GlassCard from '../components/GlassCard';
import { useLiveReadingsByZone } from '../api/useLiveReadingsByZone';
import { api } from '../api/client';

// Mirrors the tri-state control on the ESP32's own onboard dashboard.
// "on" deliberately overrides the rain sensor — that's the device's
// behaviour, and the UI shouldn't imply otherwise.
const ZONE_MODES = [
  { key: 'auto', label: 'Auto', icon: '↻', hint: 'Device waters when its soil sensor reads dry' },
  { key: 'on', label: 'Force ON', icon: '▶', hint: 'Relay held open — ignores rain and soil' },
  { key: 'off', label: 'Force OFF', icon: '■', hint: 'Relay held shut — no watering at all' },
];

export default function Control() {
  const { byZone, modes, setModes } = useLiveReadingsByZone();
  const [zones, setZones] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .getZones()
      .then(setZones)
      .catch(() => setError('Could not load zones — is the backend running?'));
  }, []);

  const setMode = async (zoneName, mode) => {
    setBusy(true);
    setError(null);
    const previous = modes[zoneName];
    setModes((m) => ({ ...m, [zoneName]: mode })); // optimistic
    try {
      await api.setZoneMode(zoneName, mode);
    } catch (err) {
      setModes((m) => ({ ...m, [zoneName]: previous })); // roll back
      setError(err.message || 'Could not change that zone.');
    } finally {
      setBusy(false);
    }
  };

  const emergencyStop = async () => {
    if (!window.confirm('Emergency stop? This forces every zone OFF immediately.')) return;
    setBusy(true);
    setError(null);
    try {
      await api.emergencyStop();
      setModes((m) => {
        const next = { ...m };
        zones.forEach((z) => (next[z.name] = 'off'));
        return next;
      });
    } catch (err) {
      setError(err.message || 'Emergency stop failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-wrap">
      <div className="page-eyebrow">IRRIGATION</div>
      <h1 className="page-title" style={{ marginBottom: 6 }}>
        Zone Control
      </h1>
      <p style={{ fontSize: 13, color: 'var(--ink-soft)', marginBottom: 20, lineHeight: 1.5 }}>
        Each zone has its own soil sensor and relay. Changes reach the device within a few
        seconds — it checks in on its own rather than being called directly, so this keeps
        working even when the device is on mobile data.
      </p>

      {error && (
        <GlassCard className="card" style={{ marginBottom: 16, fontSize: 13, color: 'var(--red)' }}>
          {error}
        </GlassCard>
      )}

      {zones.length === 0 && !error && (
        <p style={{ color: 'var(--ink-soft)', padding: '20px 0' }}>Loading zones…</p>
      )}

      {zones.map((zone) => {
        const reading = byZone[zone.name];
        const mode = modes[zone.name] || 'auto';
        const relayOn = reading?.pumpOn;

        return (
          <GlassCard key={zone._id} className="card" style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: relayOn ? 'rgba(31,138,95,0.14)' : 'rgba(31,122,176,0.10)',
                  border: `1px solid ${relayOn ? 'rgba(31,138,95,0.35)' : 'rgba(31,122,176,0.25)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 20,
                }}
              >
                {zone.plant?.icon || '🌱'}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{zone.name}</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-soft)' }}>
                  {reading
                    ? `Soil ${Math.round(reading.soilMoisture)}%`
                    : 'Waiting for device…'}
                  {zone.plant ? ` · ${zone.plant.name}` : ''}
                </div>
              </div>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: 14,
                  color: relayOn ? 'var(--green-deep)' : 'var(--ink-tertiary)',
                }}
              >
                {reading ? (relayOn ? 'WATERING' : 'IDLE') : '—'}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {ZONE_MODES.map((m) => (
                <button
                  key={m.key}
                  className={`chip${mode === m.key ? ' active' : ''}`}
                  disabled={busy}
                  title={m.hint}
                  onClick={() => setMode(zone.name, m.key)}
                  style={{ flex: 1, justifyContent: 'center' }}
                >
                  <span>{m.icon}</span> {m.label}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 11.5, color: 'var(--ink-tertiary)', marginTop: 10 }}>
              {ZONE_MODES.find((m) => m.key === mode)?.hint}
            </div>
          </GlassCard>
        );
      })}

      <button
        className="btn btn-outline-danger"
        style={{ width: '100%', marginTop: 6 }}
        disabled={busy || zones.length === 0}
        onClick={emergencyStop}
      >
        ⏹ Emergency Stop — force all zones off
      </button>
    </div>
  );
}
