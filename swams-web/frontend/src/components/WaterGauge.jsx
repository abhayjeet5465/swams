import React from 'react';

export default function WaterGauge({ value = 0, size = 128, strokeWidth = 10, label, unit = '%' }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circumference - (clamped / 100) * circumference;
  const gradId = `gauge-grad-${label?.replace(/\s+/g, '') || Math.random()}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: size }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size}>
          <defs>
            <linearGradient id={gradId} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="var(--green)" />
              <stop offset="100%" stopColor="var(--blue)" />
            </linearGradient>
          </defs>
          <circle cx={size / 2} cy={size / 2} r={radius} stroke="var(--track-bg)" strokeWidth={strokeWidth} fill="none" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            fill="none"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dashoffset 0.8s ease' }}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span className="value-font" style={{ fontSize: 25, color: 'var(--ink)' }}>
            {Math.round(clamped)}
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink-soft)', fontFamily: 'Manrope' }}>{unit}</span>
          </span>
        </div>
      </div>
      {label && (
        <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 600, color: 'var(--ink-soft)', textAlign: 'center' }}>
          {label}
        </div>
      )}
    </div>
  );
}
