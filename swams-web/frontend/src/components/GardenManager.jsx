import React, { useEffect, useRef, useState } from 'react';
import GlassCard from './GlassCard';
import { api } from '../api/client';
import { classifySoilImage } from '../utils/soilClassifier';

const WATER_NEED_COLOR = {
  low: 'var(--amber)',
  moderate: 'var(--blue-deep)',
  high: 'var(--green-deep)',
};

const inputStyle = {
  padding: '9px 12px',
  borderRadius: 10,
  border: '1.5px solid var(--glass-border)',
  background: 'var(--glass-strong)',
  color: 'var(--ink)',
  fontSize: 13,
  fontFamily: 'Manrope',
  width: '100%',
};

const EMPTY_FORM = {
  name: '',
  icon: '🌱',
  waterNeed: 'moderate',
  idealMoistureMin: 35,
  idealMoistureMax: 60,
  idealTempMin: 18,
  idealTempMax: 35,
  soilCompatible: '',
  soilType: 'Loamy',
  description: '',
  wateringTips: '',
};

export default function GardenManager() {
  const [zones, setZones] = useState([]);
  const [plants, setPlants] = useState([]);
  const [newZoneName, setNewZoneName] = useState('');
  const [error, setError] = useState(null);
  const [showAddPlant, setShowAddPlant] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [loadingSoil, setLoadingSoil] = useState(false);
  const [soilDetection, setSoilDetection] = useState(null);
  const soilFileInputRef = useRef(null);

  const reload = () => {
    api.getZones().then(setZones).catch(() => setError('Could not load zones — is the backend running?'));
    api.getPlants().then(setPlants).catch(() => {});
  };

  const handleDetectAI = async () => {
    if (!form.name.trim()) return;
    setLoadingAI(true);
    setFormError(null);
    try {
      const res = await api.resolvePlantAI({ name: form.name.trim(), soilType: form.soilType });
      setForm({
        ...form,
        icon: res.icon || '🌱',
        waterNeed: res.waterNeed || 'moderate',
        idealMoistureMin: res.idealMoistureMin ?? 35,
        idealMoistureMax: res.idealMoistureMax ?? 60,
        idealTempMin: res.idealTempMin ?? 18,
        idealTempMax: res.idealTempMax ?? 35,
        soilCompatible: res.soilCompatible || '',
        description: res.description || '',
        wateringTips: res.wateringTips || '',
      });
    } catch (err) {
      setFormError(err.message || 'AI Lookup failed. Please fill manually.');
    } finally {
      setLoadingAI(false);
    }
  };

  useEffect(reload, []);

  const handleDetectSoilPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again later
    if (!file) return;

    setLoadingSoil(true);
    setSoilDetection(null);
    setFormError(null);
    try {
      const imgUrl = URL.createObjectURL(file);
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = imgUrl;
      });
      const result = await classifySoilImage(img);
      URL.revokeObjectURL(imgUrl);
      setForm((f) => ({ ...f, soilType: result.label }));
      setSoilDetection(result);
    } catch (err) {
      setFormError(err.message || 'Soil detection failed. Please select manually.');
    } finally {
      setLoadingSoil(false);
    }
  };

  const assignPlant = async (zoneId, plantId) => {
    try {
      await api.updateZone(zoneId, { plantId: plantId || null });
      reload();
    } catch {
      setError('Could not save that assignment.');
    }
  };

  const addZone = async () => {
    if (!newZoneName.trim()) return;
    try {
      await api.createZone({ name: newZoneName.trim() });
      setNewZoneName('');
      reload();
    } catch (err) {
      setError(err.message || 'Could not create zone.');
    }
  };

  const removeZone = async (id) => {
    if (!window.confirm('Remove this zone? Its plant assignment will be lost.')) return;
    try {
      await api.deleteZone(id);
      reload();
    } catch {
      setError('Could not remove that zone.');
    }
  };

  const submitPlant = async () => {
    setFormError(null);
    if (!form.name.trim()) return setFormError('Give it a name.');
    if (Number(form.idealMoistureMin) >= Number(form.idealMoistureMax)) {
      return setFormError('Min moisture must be less than max moisture.');
    }
    setSaving(true);
    try {
      await api.createPlant({
        name: form.name.trim(),
        icon: form.icon || '🌱',
        waterNeed: form.waterNeed,
        idealMoistureMin: Number(form.idealMoistureMin),
        idealMoistureMax: Number(form.idealMoistureMax),
        idealTempMin: Number(form.idealTempMin),
        idealTempMax: Number(form.idealTempMax),
        soilCompatible: form.soilCompatible.trim(),
        soilType: form.soilType,
        description: form.description.trim(),
        wateringTips: form.wateringTips.trim(),
      });
      setForm(EMPTY_FORM);
      setShowAddPlant(false);
      setSoilDetection(null);
      reload();
    } catch (err) {
      setFormError(err.message || 'Could not save that plant.');
    } finally {
      setSaving(false);
    }
  };

  const removePlant = async (id) => {
    if (!window.confirm('Delete this custom plant? Any zone using it will fall back to no plant assigned.')) return;
    try {
      await api.deletePlant(id);
      reload();
    } catch {
      setError('Could not delete that plant.');
    }
  };

  const customPlants = plants.filter((p) => p.custom);

  return (
    <GlassCard className="card">
      <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 4 }}>My Garden</div>
      <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginBottom: 14 }}>
        Assign a plant to each zone so AI Smart Mode waters to that plant's actual needs
        instead of one flat threshold.
      </div>

      {error && <div style={{ fontSize: 12.5, color: 'var(--red)', marginBottom: 10 }}>{error}</div>}

      {zones.map((zone) => (
        <div
          key={zone._id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '10px 0',
            borderTop: '1px solid var(--divider)',
          }}
        >
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>{zone.name}</div>
            {zone.plant && (
              <div style={{ fontSize: 11.5, color: WATER_NEED_COLOR[zone.plant.waterNeed] || 'var(--ink-soft)' }}>
                {zone.plant.icon} {zone.plant.waterNeed} water need · {zone.plant.idealMoistureMin}–{zone.plant.idealMoistureMax}% moisture
                {zone.plant.custom && ' · custom'}
              </div>
            )}
          </div>
          <select
            value={zone.plantId || ''}
            onChange={(e) => assignPlant(zone._id, e.target.value)}
            style={{ ...inputStyle, width: 'auto', padding: '7px 10px', fontSize: 12.5 }}
          >
            <option value="">No plant assigned</option>
            {plants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.icon} {p.name}
                {p.custom ? ' (custom)' : ''}
              </option>
            ))}
          </select>
          <button
            onClick={() => removeZone(zone._id)}
            style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer', fontSize: 16, padding: '4px 6px' }}
            aria-label={`Remove ${zone.name}`}
            title="Remove zone"
          >
            ✕
          </button>
        </div>
      ))}

      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <input
          value={newZoneName}
          onChange={(e) => setNewZoneName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addZone()}
          placeholder="New zone name, e.g. Backyard"
          style={{ ...inputStyle, flex: 1 }}
        />
        <button className="chip" onClick={addZone}>
          + Add zone
        </button>
      </div>

      {/* Custom plants ------------------------------------------------ */}
      <div style={{ borderTop: '1px solid var(--divider)', marginTop: 18, paddingTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: customPlants.length || showAddPlant ? 10 : 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700 }}>Your custom plants</div>
          <button
            className="chip"
            onClick={() => {
              setShowAddPlant((s) => !s);
              setSoilDetection(null);
            }}
          >
            {showAddPlant ? 'Cancel' : '+ Add custom plant'}
          </button>
        </div>

        {customPlants.map((p) => (
          <div
            key={p.id}
            style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '12px 0', borderTop: '1px solid var(--divider)' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 18 }}>{p.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{p.name} <span style={{ fontSize: 11, color: 'var(--ink-soft)', fontWeight: 400 }}>({p.soilType} Soil)</span></div>
                <div style={{ fontSize: 11, color: WATER_NEED_COLOR[p.waterNeed] || 'var(--ink-soft)' }}>
                  {p.waterNeed} water need · {p.idealMoistureMin}–{p.idealMoistureMax}% moisture · {p.idealTempMin}–{p.idealTempMax}°C temp
                </div>
              </div>
              <button
                onClick={() => removePlant(p.id)}
                style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer', fontSize: 14 }}
                title="Delete custom plant"
              >
                ✕
              </button>
            </div>
            {p.soilCompatible && (
              <div style={{ fontSize: 11.5, color: 'var(--ink-soft)', paddingLeft: 28, fontStyle: 'italic' }}>
                Soil compatibility: {p.soilCompatible}
              </div>
            )}
            {p.wateringTips && (
              <div style={{ fontSize: 11.5, color: 'var(--blue-deep)', paddingLeft: 28 }}>
                💡 AI Tip: {p.wateringTips}
              </div>
            )}
          </div>
        ))}

        {showAddPlant && (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {formError && <div style={{ fontSize: 12, color: 'var(--red)' }}>{formError}</div>}

            <div style={{ display: 'flex', gap: 8 }}>
              <select
                value={form.soilType}
                onChange={(e) => setForm({ ...form, soilType: e.target.value })}
                style={{ ...inputStyle, width: '45%' }}
              >
                <option value="Loamy">Loamy Soil</option>
                <option value="Sandy">Sandy Soil</option>
                <option value="Clay">Clay Soil</option>
                <option value="Silty">Silty Soil</option>
              </select>
              <button
                className="chip"
                onClick={handleDetectAI}
                disabled={loadingAI || !form.name.trim()}
                style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, height: 38, padding: '0 12px' }}
              >
                {loadingAI ? 'AI Working…' : '✨ Auto-Fill with AI'}
              </button>
              <input
                ref={soilFileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleDetectSoilPhoto}
                style={{ display: 'none' }}
              />
              <button
                className="chip"
                onClick={() => soilFileInputRef.current?.click()}
                disabled={loadingSoil}
                style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, height: 38, padding: '0 12px' }}
              >
                {loadingSoil ? 'Analyzing…' : '📷 Detect Soil from Photo'}
              </button>
            </div>

            {soilDetection && (
              <div style={{ fontSize: 11.5, color: 'var(--ink-soft)' }}>
                Detected: {soilDetection.label} soil ({Math.round(soilDetection.confidence * 100)}% confidence) — you
                can still change it above. Note: photo detection doesn't recognize Silty soil.
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value })}
                placeholder="🌱"
                maxLength={4}
                style={{ ...inputStyle, width: 56, textAlign: 'center' }}
                title="Emoji icon (optional)"
              />
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Plant name, e.g. Wheat"
                style={{ ...inputStyle, flex: 1 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <select
                value={form.waterNeed}
                onChange={(e) => setForm({ ...form, waterNeed: e.target.value })}
                style={{ ...inputStyle, flex: 1 }}
              >
                <option value="low">Low water need</option>
                <option value="moderate">Moderate water need</option>
                <option value="high">High water need</option>
              </select>
            </div>

            <div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-soft)', marginBottom: 6 }}>
                Ideal soil moisture range — {form.idealMoistureMin}%–{form.idealMoistureMax}%
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--ink-tertiary)', width: 24 }}>Min</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={form.idealMoistureMin}
                  onChange={(e) => setForm({ ...form, idealMoistureMin: Number(e.target.value) })}
                  style={{ flex: 1, accentColor: 'var(--green)' }}
                />
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--ink-tertiary)', width: 24 }}>Max</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={form.idealMoistureMax}
                  onChange={(e) => setForm({ ...form, idealMoistureMax: Number(e.target.value) })}
                  style={{ flex: 1, accentColor: 'var(--blue)' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Ideal Temp Range (°C):</span>
              <input
                type="number"
                placeholder="Min"
                value={form.idealTempMin}
                onChange={(e) => setForm({ ...form, idealTempMin: Number(e.target.value) })}
                style={{ ...inputStyle, width: 70 }}
              />
              <span style={{ color: 'var(--ink-soft)' }}>to</span>
              <input
                type="number"
                placeholder="Max"
                value={form.idealTempMax}
                onChange={(e) => setForm({ ...form, idealTempMax: Number(e.target.value) })}
                style={{ ...inputStyle, width: 70 }}
              />
            </div>

            <input
              value={form.soilCompatible}
              onChange={(e) => setForm({ ...form, soilCompatible: e.target.value })}
              placeholder="Soil compatibility, e.g. Thrives in sandy loam."
              style={inputStyle}
            />

            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder={'Care notes (optional) — e.g. "Water deeply twice a week, avoid wetting leaves."'}
              rows={2}
              style={{ ...inputStyle, resize: 'vertical', fontFamily: 'Manrope' }}
            />

            <textarea
              value={form.wateringTips}
              onChange={(e) => setForm({ ...form, wateringTips: e.target.value })}
              placeholder={'Watering tips adapted to soil (optional)'}
              rows={2}
              style={{ ...inputStyle, resize: 'vertical', fontFamily: 'Manrope' }}
            />

            <button className="btn btn-primary" disabled={saving} onClick={submitPlant} style={{ alignSelf: 'flex-start' }}>
              {saving ? 'Saving…' : 'Save plant'}
            </button>
          </div>
        )}
      </div>
    </GlassCard>
  );
}
