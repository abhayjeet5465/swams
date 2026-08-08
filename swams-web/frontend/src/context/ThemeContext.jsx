import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('swams-dark') === 'true');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .getSettings()
      .then((s) => {
        setDarkMode(!!s.darkMode);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    localStorage.setItem('swams-dark', String(darkMode));
  }, [darkMode]);

  const toggle = () => {
    const next = !darkMode;
    setDarkMode(next);
    api.updateSettings({ darkMode: next }).catch(() => {});
  };

  return (
    <ThemeContext.Provider value={{ darkMode, toggle, loaded }}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
