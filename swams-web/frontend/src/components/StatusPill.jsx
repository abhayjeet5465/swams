import React from 'react';

export default function StatusPill({ label, active, inactiveLabel, activeColor = 'var(--green-deep)', pulse = false }) {
  const color = active ? activeColor : 'var(--ink-tertiary)';

  return (
    <span
      className="status-pill"
      style={{ color, borderColor: `${color}55`, background: `${color}14` }}
    >
      <span className="status-dot-wrap">
        {active && pulse && <span className="status-dot-pulse" style={{ background: color }} />}
        <span className="status-dot" style={{ background: color }} />
      </span>
      {active ? label : inactiveLabel || label}
    </span>
  );
}
