import React, { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import GlassCard from '../components/GlassCard';
import StatCard from '../components/StatCard';
import { api } from '../api/client';

function formatTime(t) {
  return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function Analytics() {
  const [summary, setSummary] = useState(null);
  const [range, setRange] = useState('day');
  const [history, setHistory] = useState([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    api.getAnalyticsSummary().then(setSummary).catch(() => setLoadError(true));
  }, []);

  useEffect(() => {
    api
      .getHistory(range)
      .then((docs) => setHistory(docs.map((d) => ({ ...d, label: formatTime(d.createdAt) }))))
      .catch(() => setHistory([]));
  }, [range]);

  return (
    <div className="page-wrap">
      <div className="page-eyebrow">INSIGHTS</div>
      <h1 className="page-title" style={{ marginBottom: 6 }}>
        Analytics
      </h1>
      <p className="page-sub" style={{ marginBottom: 20 }}>Water usage, trends, and system performance</p>

      {loadError && (
        <GlassCard className="card" style={{ marginBottom: 16, fontSize: 13 }}>
          Couldn't load analytics from the backend. Is it running on port 4000?
        </GlassCard>
      )}

      <div className="stat-grid" style={{ marginBottom: 8 }}>
        <StatCard icon="📅" label="Today" value={summary?.dailyLiters ?? '—'} unit="L used" tone="blue" />
        <StatCard icon="📆" label="This Week" value={summary?.weeklyLiters ?? '—'} unit="L used" tone="blue" />
        <StatCard icon="🗓️" label="This Month" value={summary?.monthlyLiters ?? '—'} unit="L used" tone="blue" />
        <StatCard icon="⏱️" label="Pump Runtime" value={summary?.pumpRuntimeMinutes ?? '—'} unit="min (30d)" tone="amber" />
        <StatCard icon="💚" label="Water Saved" value={summary?.waterSavedLiters ?? '—'} unit="L vs. fixed schedule" tone="green" />
      </div>

      <div className="section-label">Trends</div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {['day', 'week', 'month'].map((r) => (
          <button key={r} className={`chip${range === r ? ' active' : ''}`} onClick={() => setRange(r)}>
            {r === 'day' ? 'Last 24h' : r === 'week' ? 'Last 7 days' : 'Last 30 days'}
          </button>
        ))}
      </div>

      <GlassCard className="card" style={{ marginBottom: 20 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>Soil Moisture Trend (%)</div>
        {history.length === 0 ? (
          <EmptyChartNote />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--divider)" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink-soft)' }} minTickGap={30} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--ink-soft)' }} width={32} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--glass-border)' }} />
              <Line type="monotone" dataKey="soilMoisture" stroke="var(--blue)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </GlassCard>

      <GlassCard className="card">
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>Temperature Trend (°C)</div>
        {history.length === 0 ? (
          <EmptyChartNote />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--divider)" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink-soft)' }} minTickGap={30} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--ink-soft)' }} width={32} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--glass-border)' }} />
              <Line type="monotone" dataKey="temperature" stroke="var(--amber)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </GlassCard>
    </div>
  );
}

function EmptyChartNote() {
  return (
    <div style={{ fontSize: 12.5, color: 'var(--ink-tertiary)', padding: '30px 0', textAlign: 'center' }}>
      Not enough history yet — the simulator writes a new reading every few seconds,
      so this fills in shortly after the backend starts (with MongoDB connected).
    </div>
  );
}
