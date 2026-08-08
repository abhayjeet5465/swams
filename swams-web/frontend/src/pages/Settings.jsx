import React, { useEffect, useState } from 'react';
import GlassCard from '../components/GlassCard';
import GardenManager from '../components/GardenManager';
import { api } from '../api/client';
import { useTheme } from '../context/ThemeContext';

const NOTIF_LABELS = {
  soilDry: 'Soil becomes dry',
  wateringStart: 'Watering starts',
  wateringComplete: 'Watering completes',
  rainDetected: 'Rain detected',
  tankEmpty: 'Tank is empty',
  pumpFault: 'Pump fault occurs',
  leakDetected: 'Water leak detected',
  wifiDisconnect: 'Wi-Fi disconnects',
  highTemperature: 'High temperature detected',
};

export default function Settings() {
  const { darkMode, toggle } = useTheme();
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    api
      .getSettings()
      .then(setSettings)
      .catch(() => setLoadError(true));
  }, []);

  const save = async (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    setSaving(true);
    try {
      await api.updateSettings(patch);
      setSavedAt(new Date());
    } catch {
      // keep optimistic UI; backend may be offline
    } finally {
      setSaving(false);
    }
  };

  const toggleNotification = (key) => {
    save({ notifications: { ...settings.notifications, [key]: !settings.notifications[key] } });
  };

  if (!settings) {
    return (
      <div className="page-wrap">
        <p style={{ color: 'var(--ink-soft)', padding: '40px 0' }}>
          {loadError ? "Couldn't load settings — is the backend running?" : 'Loading…'}
        </p>
      </div>
    );
  }

  return (
    <div className="page-wrap">
      <div className="page-eyebrow">PREFERENCES</div>
      <h1 className="page-title" style={{ marginBottom: 6 }}>
        Settings
      </h1>
      <p className="page-sub" style={{ marginBottom: 4 }}>
        {saving ? 'Saving…' : savedAt ? `Saved ${savedAt.toLocaleTimeString()}` : 'Changes save automatically'}
      </p>

      <div className="section-label">Appearance</div>
      <GlassCard className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14.5 }}>Dark Mode</div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-soft)' }}>Switch between light and dark themes</div>
        </div>
        <button className={`chip${darkMode ? ' active' : ''}`} onClick={toggle}>
          {darkMode ? 'On' : 'Off'}
        </button>
      </GlassCard>

      <div className="section-label">My Garden</div>
      <div style={{ marginBottom: 16 }}>
        <GardenManager />
      </div>

      <div className="section-label">Units</div>
      <GlassCard className="card" style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button
          className={`chip${settings.units === 'metric' ? ' active' : ''}`}
          onClick={() => save({ units: 'metric' })}
        >
          °C · Liters
        </button>
        <button
          className={`chip${settings.units === 'imperial' ? ' active' : ''}`}
          onClick={() => save({ units: 'imperial' })}
        >
          °F · Gallons
        </button>
      </GlassCard>

      <div className="section-label">Irrigation</div>
      <GlassCard className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 4 }}>
          Moisture Threshold — {settings.moistureThreshold}%
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginBottom: 12 }}>
          Automatic mode waters when soil moisture drops below this level
        </div>
        <input
          type="range"
          min="10"
          max="70"
          value={settings.moistureThreshold}
          onChange={(e) => setSettings({ ...settings, moistureThreshold: Number(e.target.value) })}
          onMouseUp={(e) => save({ moistureThreshold: Number(e.target.value) })}
          onTouchEnd={(e) => save({ moistureThreshold: Number(e.target.value) })}
          style={{ width: '100%', accentColor: 'var(--green)' }}
        />
      </GlassCard>

      <GlassCard className="card" style={{ display: 'flex', gap: 20, marginBottom: 16 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5 }}>Holiday Mode</div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-soft)' }}>Pause all scheduled irrigation</div>
        </div>
        <button className={`chip${settings.holidayMode ? ' active' : ''}`} onClick={() => save({ holidayMode: !settings.holidayMode })}>
          {settings.holidayMode ? 'On' : 'Off'}
        </button>
      </GlassCard>

      <GlassCard className="card" style={{ display: 'flex', gap: 20, marginBottom: 16 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5 }}>Rain Delay</div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-soft)' }}>Skip watering automatically when rain is detected</div>
        </div>
        <button className={`chip${settings.rainDelay ? ' active' : ''}`} onClick={() => save({ rainDelay: !settings.rainDelay })}>
          {settings.rainDelay ? 'On' : 'Off'}
        </button>
      </GlassCard>

      <div className="section-label">Notifications</div>
      <GlassCard className="card">
        {Object.entries(NOTIF_LABELS).map(([key, label], i) => (
          <div
            key={key}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '11px 0',
              borderTop: i === 0 ? 'none' : '1px solid var(--divider)',
            }}
          >
            <span style={{ fontSize: 13.5 }}>{label}</span>
            <button
              className={`chip${settings.notifications[key] ? ' active' : ''}`}
              style={{ padding: '5px 12px', fontSize: 11.5 }}
              onClick={() => toggleNotification(key)}
            >
              {settings.notifications[key] ? 'On' : 'Off'}
            </button>
          </div>
        ))}
      </GlassCard>
    </div>
  );
}
