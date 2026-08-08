import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import './Navbar.css';

const LINKS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/control', label: 'Control' },
  { to: '/analytics', label: 'Analytics' },
  { to: '/settings', label: 'Settings' },
];

export default function Navbar() {
  const { darkMode, toggle } = useTheme();
  const [open, setOpen] = useState(false);

  const linkClass = ({ isActive }) => `navbar-link${isActive ? ' active' : ''}`;

  return (
    <>
      <header className="navbar glass">
        <div className="navbar-brand">
          <div className="navbar-logo">S</div>
          <div>
            <div className="navbar-title">SWaMS</div>
            <div className="navbar-sub">SMART WATER MANAGEMENT</div>
          </div>
        </div>

        <nav className="navbar-links">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={linkClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="navbar-actions">
          <button
            className="navbar-icon-btn"
            onClick={toggle}
            aria-label="Toggle dark mode"
            title="Toggle dark mode"
          >
            {darkMode ? '☀️' : '🌙'}
          </button>
          <button
            className="navbar-icon-btn navbar-hamburger"
            onClick={() => setOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? '✕' : '☰'}
          </button>
        </div>
      </header>

      <nav className={`navbar-mobile-panel glass${open ? ' open' : ''}`}>
        {LINKS.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            className={linkClass}
            onClick={() => setOpen(false)}
          >
            {link.label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
