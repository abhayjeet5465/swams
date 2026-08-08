import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as ImagePicker from 'expo-image-picker';
import { useAppTheme } from '../context/ThemeContext';
import { fonts, spacing, radius } from '../theme/theme';
import GlassCard from './GlassCard';
import PlantPickerModal from './PlantPickerModal';
import { api } from '../data/api';
import { classifySoilImage } from '../data/soilClassifier';

const WATER_NEED_COLOR = { low: 'amber', moderate: 'accentBlueDeep', high: 'accentGreenDeep' };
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

export default function GardenManagerMobile() {
  const { theme } = useAppTheme();
  const [zones, setZones] = useState([]);
  const [plants, setPlants] = useState([]);
  const [newZoneName, setNewZoneName] = useState('');
  const [pickerZoneId, setPickerZoneId] = useState(null);
  const [showAddPlant, setShowAddPlant] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [loadingAI, setLoadingAI] = useState(false);
  const [loadingSoil, setLoadingSoil] = useState(false);
  const [soilDetection, setSoilDetection] = useState(null);

  const reload = () => {
    api.getZones().then(setZones).catch(() => {});
    api.getPlants().then(setPlants).catch(() => {});
  };

  const handleDetectAI = async () => {
    if (!form.name.trim()) return Alert.alert('Enter a plant name');
    setLoadingAI(true);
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
      Alert.alert('AI Detection failed', err.message || 'Please fill in manually.');
    } finally {
      setLoadingAI(false);
    }
  };

  useEffect(reload, []);

  const handleDetectSoilPhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    const result = await (permission.granted
      ? ImagePicker.launchCameraAsync({ quality: 0.7 })
      : ImagePicker.launchImageLibraryAsync({ quality: 0.7 }));
    if (result.canceled || !result.assets?.length) return;

    setLoadingSoil(true);
    setSoilDetection(null);
    try {
      const prediction = await classifySoilImage(result.assets[0].uri);
      setForm((f) => ({ ...f, soilType: prediction.label }));
      setSoilDetection(prediction);
    } catch (err) {
      Alert.alert('Soil detection failed', err.message || 'Please select manually.');
    } finally {
      setLoadingSoil(false);
    }
  };

  const assignPlant = async (zoneId, plantId) => {
    setPickerZoneId(null);
    try {
      await api.updateZone(zoneId, { plantId });
      reload();
    } catch (err) {
      Alert.alert('Could not save', err.message);
    }
  };

  const addZone = async () => {
    if (!newZoneName.trim()) return;
    try {
      await api.createZone({ name: newZoneName.trim() });
      setNewZoneName('');
      reload();
    } catch (err) {
      Alert.alert('Could not add zone', err.message);
    }
  };

  const removeZone = (id, name) => {
    Alert.alert('Remove zone?', `"${name}" and its plant assignment will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteZone(id);
            reload();
          } catch {
            Alert.alert('Could not remove that zone.');
          }
        },
      },
    ]);
  };

  const submitPlant = async () => {
    if (!form.name.trim()) return Alert.alert('Give it a name first.');
    if (form.idealMoistureMin >= form.idealMoistureMax) {
      return Alert.alert('Moisture range invalid', 'Min must be less than max.');
    }
    setSaving(true);
    try {
      await api.createPlant({
        ...form,
        name: form.name.trim(),
        idealMoistureMin: Number(form.idealMoistureMin),
        idealMoistureMax: Number(form.idealMoistureMax),
        idealTempMin: Number(form.idealTempMin),
        idealTempMax: Number(form.idealTempMax),
      });
      setForm(EMPTY_FORM);
      setShowAddPlant(false);
      setSoilDetection(null);
      reload();
    } catch (err) {
      Alert.alert('Could not save that plant', err.message);
    } finally {
      setSaving(false);
    }
  };

  const removePlant = (id, name) => {
    Alert.alert('Delete plant?', `"${name}" will be removed. Zones using it will show no plant assigned.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deletePlant(id);
            reload();
          } catch {
            Alert.alert('Could not delete that plant.');
          }
        },
      },
    ]);
  };

  const customPlants = plants.filter((p) => p.custom);
  const activePickerZone = zones.find((z) => z._id === pickerZoneId);

  return (
    <GlassCard style={{ marginBottom: spacing.md }}>
      <View style={styles.pad}>
        <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: fonts.bodyBold }]}>My Garden</Text>
        <Text style={[styles.sub, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
          Assign a plant to each zone so AI Smart Mode waters to its actual needs.
        </Text>

        {zones.map((zone) => (
          <TouchableOpacity
            key={zone._id}
            style={[styles.zoneRow, { borderTopColor: theme.colors.divider }]}
            onPress={() => setPickerZoneId(zone._id)}
            activeOpacity={0.7}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.zoneName, { color: theme.colors.textPrimary, fontFamily: fonts.bodySemibold }]}>
                {zone.name}
              </Text>
              {zone.plant ? (
                <Text style={{ fontSize: 11.5, color: theme.colors[WATER_NEED_COLOR[zone.plant.waterNeed]] || theme.colors.textSecondary, fontFamily: fonts.body }}>
                  {zone.plant.icon} {zone.plant.waterNeed} water need · {zone.plant.idealMoistureMin}–{zone.plant.idealMoistureMax}%
                  {zone.plant.custom ? ' · custom' : ''}
                </Text>
              ) : (
                <Text style={{ fontSize: 11.5, color: theme.colors.textTertiary, fontFamily: fonts.body }}>
                  Tap to assign a plant
                </Text>
              )}
            </View>
            <TouchableOpacity onPress={() => removeZone(zone._id, zone.name)} hitSlop={8}>
              <Ionicons name="close-circle-outline" size={18} color={theme.colors.red} />
            </TouchableOpacity>
          </TouchableOpacity>
        ))}

        <View style={styles.addZoneRow}>
          <TextInput
            value={newZoneName}
            onChangeText={setNewZoneName}
            placeholder="New zone name, e.g. Backyard"
            placeholderTextColor={theme.colors.textTertiary}
            onSubmitEditing={addZone}
            style={[styles.input, { flex: 1, color: theme.colors.textPrimary, borderColor: theme.colors.glassBorder, backgroundColor: theme.colors.surfaceGlassStrong }]}
          />
          <TouchableOpacity onPress={addZone} style={[styles.smallBtn, { backgroundColor: theme.colors.accentGreen }]}>
            <Text style={{ color: '#fff', fontFamily: fonts.bodyBold, fontSize: 12.5 }}>+ Zone</Text>
          </TouchableOpacity>
        </View>

        {/* Custom plants */}
        <View style={[styles.divider, { borderTopColor: theme.colors.divider }]}>
          <View style={styles.customHeader}>
            <Text style={[styles.subheading, { color: theme.colors.textPrimary, fontFamily: fonts.bodyBold }]}>
              Your custom plants
            </Text>
            <TouchableOpacity
              onPress={() => {
                setShowAddPlant((s) => !s);
                setSoilDetection(null);
              }}
            >
              <Text style={{ color: theme.colors.accentGreenDeep, fontFamily: fonts.bodyBold, fontSize: 12.5 }}>
                {showAddPlant ? 'Cancel' : '+ Add plant'}
              </Text>
            </TouchableOpacity>
          </View>

          {customPlants.map((p) => (
            <View key={p.id} style={[{ borderTopColor: theme.colors.divider, paddingVertical: 10, borderTopWidth: 1 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 16 }}>{p.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12.5, color: theme.colors.textPrimary, fontFamily: fonts.bodyMedium }}>{p.name} ({p.soilType} Soil)</Text>
                  <Text style={{ fontSize: 10.5, color: theme.colors[WATER_NEED_COLOR[p.waterNeed]] || theme.colors.textSecondary, fontFamily: fonts.body }}>
                    {p.waterNeed} · {p.idealMoistureMin}–{p.idealMoistureMax}% · {p.idealTempMin}–{p.idealTempMax}°C
                  </Text>
                </View>
                <TouchableOpacity onPress={() => removePlant(p.id, p.name)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={15} color={theme.colors.red} />
                </TouchableOpacity>
              </View>
              {p.soilCompatible ? (
                <Text style={{ fontSize: 10, color: theme.colors.textSecondary, fontFamily: fonts.body, paddingLeft: 24, fontStyle: 'italic', marginTop: 2 }}>
                  Soil compatibility: {p.soilCompatible}
                </Text>
              ) : null}
              {p.wateringTips ? (
                <Text style={{ fontSize: 10, color: theme.colors.accentBlueDeep, fontFamily: fonts.bodyMedium, paddingLeft: 24, marginTop: 2 }}>
                  💡 AI Tip: {p.wateringTips}
                </Text>
              ) : null}
            </View>
          ))}

          {showAddPlant && (
            <View style={styles.form}>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginBottom: 4 }}>
                <Text style={{ fontSize: 11, color: theme.colors.textSecondary, fontFamily: fonts.body }}>Soil:</Text>
                {['Loamy', 'Sandy', 'Clay', 'Silty'].map((st) => (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setForm({ ...form, soilType: st })}
                    style={[
                      styles.waterNeedChip,
                      {
                        paddingVertical: 4,
                        backgroundColor: form.soilType === st ? theme.colors.accentGreen : theme.colors.surfaceGlassStrong,
                        borderColor: form.soilType === st ? theme.colors.accentGreen : theme.colors.glassBorder,
                      },
                    ]}
                  >
                    <Text style={{ color: form.soilType === st ? '#fff' : theme.colors.textSecondary, fontSize: 10, fontFamily: fonts.bodyBold }}>
                      {st}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                onPress={handleDetectAI}
                disabled={loadingAI || !form.name.trim()}
                style={[styles.saveBtn, { backgroundColor: theme.colors.accentBlueDeep, marginTop: 2, opacity: (loadingAI || !form.name.trim()) ? 0.6 : 1 }]}
              >
                <Text style={{ color: '#fff', fontFamily: fonts.bodyBold, fontSize: 12 }}>
                  {loadingAI ? 'AI Working…' : '✨ Auto-Fill with AI'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleDetectSoilPhoto}
                disabled={loadingSoil}
                style={[styles.saveBtn, { backgroundColor: theme.colors.accentGreenDeep, marginTop: 2, opacity: loadingSoil ? 0.6 : 1 }]}
              >
                <Text style={{ color: '#fff', fontFamily: fonts.bodyBold, fontSize: 12 }}>
                  {loadingSoil ? 'Analyzing…' : '📷 Detect Soil from Photo'}
                </Text>
              </TouchableOpacity>

              {soilDetection && (
                <Text style={{ fontSize: 10.5, color: theme.colors.textSecondary, fontFamily: fonts.body }}>
                  Detected: {soilDetection.label} soil ({Math.round(soilDetection.confidence * 100)}% confidence) — you can still change it above. Note: photo detection doesn't recognize Silty soil.
                </Text>
              )}

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                <TextInput
                  value={form.icon}
                  onChangeText={(v) => setForm({ ...form, icon: v })}
                  maxLength={4}
                  style={[styles.input, { width: 52, textAlign: 'center', color: theme.colors.textPrimary, borderColor: theme.colors.glassBorder, backgroundColor: theme.colors.surfaceGlassStrong }]}
                />
                <TextInput
                  value={form.name}
                  onChangeText={(v) => setForm({ ...form, name: v })}
                  placeholder="Plant name, e.g. Wheat"
                  placeholderTextColor={theme.colors.textTertiary}
                  style={[styles.input, { flex: 1, color: theme.colors.textPrimary, borderColor: theme.colors.glassBorder, backgroundColor: theme.colors.surfaceGlassStrong }]}
                />
              </View>

              <View style={styles.waterNeedRow}>
                {['low', 'moderate', 'high'].map((wn) => (
                  <TouchableOpacity
                    key={wn}
                    onPress={() => setForm({ ...form, waterNeed: wn })}
                    style={[
                      styles.waterNeedChip,
                      {
                        backgroundColor: form.waterNeed === wn ? theme.colors.accentGreen : theme.colors.surfaceGlassStrong,
                        borderColor: form.waterNeed === wn ? theme.colors.accentGreen : theme.colors.glassBorder,
                      },
                    ]}
                  >
                    <Text style={{ color: form.waterNeed === wn ? '#fff' : theme.colors.textSecondary, fontSize: 11.5, fontFamily: fonts.bodyBold }}>
                      {wn}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={{ fontSize: 11, color: theme.colors.textSecondary, fontFamily: fonts.body }}>
                Ideal moisture: {form.idealMoistureMin}%–{form.idealMoistureMax}%
              </Text>
              <View style={styles.sliderRow}>
                <Text style={{ fontSize: 10, color: theme.colors.textTertiary, width: 24 }}>Min</Text>
                <Slider
                  style={{ flex: 1, height: 32 }}
                  minimumValue={0}
                  maximumValue={100}
                  step={1}
                  value={form.idealMoistureMin}
                  minimumTrackTintColor={theme.colors.accentGreen}
                  onValueChange={(v) => setForm({ ...form, idealMoistureMin: v })}
                />
              </View>
              <View style={styles.sliderRow}>
                <Text style={{ fontSize: 10, color: theme.colors.textTertiary, width: 24 }}>Max</Text>
                <Slider
                  style={{ flex: 1, height: 32 }}
                  minimumValue={0}
                  maximumValue={100}
                  step={1}
                  value={form.idealMoistureMax}
                  minimumTrackTintColor={theme.colors.accentBlue}
                  onValueChange={(v) => setForm({ ...form, idealMoistureMax: v })}
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <Text style={{ fontSize: 11, color: theme.colors.textSecondary, fontFamily: fonts.body }}>Ideal Temp Range (°C):</Text>
                <TextInput
                  value={String(form.idealTempMin)}
                  onChangeText={(v) => setForm({ ...form, idealTempMin: Number(v) || 0 })}
                  placeholder="Min"
                  keyboardType="numeric"
                  placeholderTextColor={theme.colors.textTertiary}
                  style={[styles.input, { width: 50, paddingVertical: 4, color: theme.colors.textPrimary, borderColor: theme.colors.glassBorder, backgroundColor: theme.colors.surfaceGlassStrong }]}
                />
                <Text style={{ fontSize: 11, color: theme.colors.textSecondary, fontFamily: fonts.body }}>to</Text>
                <TextInput
                  value={String(form.idealTempMax)}
                  onChangeText={(v) => setForm({ ...form, idealTempMax: Number(v) || 0 })}
                  placeholder="Max"
                  keyboardType="numeric"
                  placeholderTextColor={theme.colors.textTertiary}
                  style={[styles.input, { width: 50, paddingVertical: 4, color: theme.colors.textPrimary, borderColor: theme.colors.glassBorder, backgroundColor: theme.colors.surfaceGlassStrong }]}
                />
              </View>

              <TextInput
                value={form.soilCompatible}
                onChangeText={(v) => setForm({ ...form, soilCompatible: v })}
                placeholder="Soil compatibility"
                placeholderTextColor={theme.colors.textTertiary}
                style={[styles.input, { color: theme.colors.textPrimary, borderColor: theme.colors.glassBorder, backgroundColor: theme.colors.surfaceGlassStrong }]}
              />

              <TextInput
                value={form.description}
                onChangeText={(v) => setForm({ ...form, description: v })}
                placeholder="Care notes (optional)"
                placeholderTextColor={theme.colors.textTertiary}
                multiline
                style={[styles.input, { height: 45, textAlignVertical: 'top', color: theme.colors.textPrimary, borderColor: theme.colors.glassBorder, backgroundColor: theme.colors.surfaceGlassStrong }]}
              />

              <TextInput
                value={form.wateringTips}
                onChangeText={(v) => setForm({ ...form, wateringTips: v })}
                placeholder="Watering tips (optional)"
                placeholderTextColor={theme.colors.textTertiary}
                multiline
                style={[styles.input, { height: 45, textAlignVertical: 'top', color: theme.colors.textPrimary, borderColor: theme.colors.glassBorder, backgroundColor: theme.colors.surfaceGlassStrong }]}
              />

              <TouchableOpacity
                onPress={submitPlant}
                disabled={saving}
                style={[styles.saveBtn, { backgroundColor: theme.colors.accentGreen, opacity: saving ? 0.6 : 1 }]}
              >
                <Text style={{ color: '#fff', fontFamily: fonts.bodyBold, fontSize: 13 }}>
                  {saving ? 'Saving…' : 'Save plant'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      <PlantPickerModal
        visible={!!pickerZoneId}
        plants={plants}
        onSelect={(plantId) => assignPlant(pickerZoneId, plantId)}
        onClose={() => setPickerZoneId(null)}
      />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md },
  title: { fontSize: 14.5, marginBottom: 4 },
  sub: { fontSize: 12, marginBottom: 10, lineHeight: 17 },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1 },
  zoneName: { fontSize: 13.5 },
  addZoneRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  input: { borderWidth: 1.5, borderRadius: radius.sm, paddingVertical: 8, paddingHorizontal: 10, fontSize: 12.5, fontFamily: 'Manrope_400Regular' },
  smallBtn: { paddingHorizontal: 14, borderRadius: radius.sm, justifyContent: 'center' },
  divider: { borderTopWidth: 1, marginTop: 16, paddingTop: 12 },
  customHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  subheading: { fontSize: 12.5 },
  plantRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, borderTopWidth: 1 },
  form: { marginTop: 10, gap: 8 },
  waterNeedRow: { flexDirection: 'row', gap: 6 },
  waterNeedChip: { flex: 1, paddingVertical: 7, borderRadius: radius.sm, borderWidth: 1.5, alignItems: 'center' },
  sliderRow: { flexDirection: 'row', alignItems: 'center' },
  saveBtn: { paddingVertical: 11, borderRadius: radius.sm, alignItems: 'center', marginTop: 4 },
});
