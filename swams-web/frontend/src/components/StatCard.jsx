import React from 'react';
import GlassCard from './GlassCard';

const TONES = {
  green: { color: 'var(--green-deep)', bg: 'rgba(31,138,95,0.12)', border: 'rgba(31,138,95,0.30)' },
  blue: { color: 'var(--blue-deep)', bg: 'rgba(31,122,176,0.12)', border: 'rgba(31,122,176,0.30)' },
  amber: { color: 'var(--amber)', bg: 'rgba(201,134,47,0.14)', border: 'rgba(201,134,47,0.30)' },
  red: { color: 'var(--red)', bg: 'rgba(193,74,66,0.14)', border: 'rgba(193,74,66,0.30)' },
};

export default function StatCard({ icon, label, value, unit, statusText, tone = 'green', percent }) {
  const t = TONES[tone] || TONES.green;

  return (
    <GlassCard className="stat-card">
      <div className="stat-icon" style={{ background: t.bg, borderColor: t.border, color: t.color }}>
        {icon}
      </div>
      <div className="stat-label">{label}</div>
      <div className="stat-value value-font">
        {value} <span className="stat-unit">{unit}</span>
      </div>
      {statusText && (
        <div className="stat-status" style={{ color: t.color }}>
          {statusText}
        </div>
      )}
      {typeof percent === 'number' && (
        <div className="stat-track">
          <div
            className="stat-fill"
            style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: t.color }}
          />
        </div>
      )}
    </GlassCard>
  );
}
