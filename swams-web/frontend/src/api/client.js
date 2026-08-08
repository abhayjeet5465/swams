const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  getLatestReading: () => request('/api/readings/latest'),
  getLatestByZone: () => request('/api/readings/latest-by-zone'),
  getHistory: (range = 'day') => request(`/api/readings/history?range=${range}`),
  getAiRecommendation: () => request('/api/ai/recommendation'),
  getAnalyticsSummary: () => request('/api/analytics/summary'),
  getAlerts: (limit = 20) => request(`/api/alerts?limit=${limit}`),
  getSettings: () => request('/api/settings'),
  updateSettings: (body) => request('/api/settings', { method: 'PUT', body: JSON.stringify(body) }),
  setPump: (on) => request('/api/control/pump', { method: 'POST', body: JSON.stringify({ on }) }),
  setValve: (open) => request('/api/control/valve', { method: 'POST', body: JSON.stringify({ open }) }),
  emergencyStop: () => request('/api/control/emergency-stop', { method: 'POST' }),
  getZoneModes: () => request('/api/control/zones'),
  setZoneMode: (zone, mode) =>
    request('/api/control/zone', { method: 'POST', body: JSON.stringify({ zone, mode }) }),
  getPlants: () => request('/api/plants'),
  createPlant: (body) => request('/api/plants', { method: 'POST', body: JSON.stringify(body) }),
  deletePlant: (id) => request(`/api/plants/${id}`, { method: 'DELETE' }),
  getZones: () => request('/api/zones'),
  createZone: (body) => request('/api/zones', { method: 'POST', body: JSON.stringify(body) }),
  updateZone: (id, body) => request(`/api/zones/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteZone: (id) => request(`/api/zones/${id}`, { method: 'DELETE' }),
  resolvePlantAI: (body) => request('/api/ai/resolve-plant', { method: 'POST', body: JSON.stringify(body) }),
};
