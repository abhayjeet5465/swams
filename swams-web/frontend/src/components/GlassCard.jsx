import React from 'react';

export default function GlassCard({ children, className = '', style, ...rest }) {
  return (
    <div className={`glass ${className}`} style={style} {...rest}>
      {children}
    </div>
  );
}
