import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Screen from '../components/Screen';
import { useAppTheme } from '../context/ThemeContext';
import { fonts, spacing, radius } from '../theme/theme';
import GlassBackground from '../components/GlassBackground';
import GlassCard from '../components/GlassCard';
import ConnectionStatus from '../components/ConnectionStatus';
import { subscribeByZone, setZoneMode, emergencyStop, getZones } from '../data/sensorService';

// Mirrors the tri-state control on the ESP32's own onboard dashboard.
// "on" deliberately overrides the rain sensor — that's the device's
// behaviour, and the UI shouldn't imply otherwise.
const ZONE_MODES = [
  { key: 'auto', label: 'Auto', icon: 'refresh-outline', hint: 'Device waters when its soil sensor reads dry' },
  { key: 'on', label: 'Force ON', icon: 'play-outline', hint: 'Relay held open — ignores rain and soil' },
  { key: 'off', label: 'Force OFF', icon: 'stop-outline', hint: 'Relay held shut — no watering at all' },
];

export default function PumpControlScreen() {
  const { theme } = useAppTheme();
  const [byZone, setByZone] = useState({});
  const [modes, setModes] = useState({});
  const [zones, setZones] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = subscribeByZone(setByZone, setModes);
    getZones().then(setZones).catch(() => {});
    return unsub;
  }, []);

  const confirmAction = (title, message, onConfirm) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        style: 'destructive',
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onConfirm();
        },
      },
    ]);
  };

  const applyMode = async (zoneName, mode) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const previous = modes[zoneName];
    setModes((m) => ({ ...m, [zoneName]: mode })); // optimistic
    setBusy(true);
    try {
      await setZoneMode(zoneName, mode);
    } catch (err) {
      setModes((m) => ({ ...m, [zoneName]: previous })); // roll back
      Alert.alert('Could not change that zone', err.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (zones.length === 0) return <ConnectionStatus />;

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <Screen style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={[styles.eyebrow, { color: theme.colors.accentBlueDeep, fontFamily: fonts.bodyBold }]}>
            IRRIGATION
          </Text>
          <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: fonts.display }]}>
            Zone Control
          </Text>
          <Text style={[styles.intro, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
            Each zone has its own soil sensor and relay. Changes reach the device within a few
            seconds — it checks in on its own, so this works even on mobile data.
          </Text>

          {zones.map((zone) => {
            const reading = byZone[zone.name];
            const mode = modes[zone.name] || 'auto';
            const relayOn = reading?.pumpOn;
            const activeHint = ZONE_MODES.find((m) => m.key === mode)?.hint;

            return (
              <GlassCard key={zone._id} style={styles.card}>
                <View style={styles.cardInner}>
                  <View style={styles.cardRow}>
                    <View
                      style={[
                        styles.iconWrap,
                        {
                          backgroundColor: relayOn ? 'rgba(31,138,95,0.14)' : 'rgba(31,122,176,0.10)',
                          borderColor: relayOn ? 'rgba(31,138,95,0.35)' : 'rgba(31,122,176,0.25)',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 18 }}>{zone.plant?.icon || '🌱'}</Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: theme.colors.textPrimary, fontFamily: fonts.bodyBold }]}>
                        {zone.name}
                      </Text>
                      <Text style={[styles.cardSub, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
                        {reading ? `Soil ${Math.round(reading.soilMoisture)}%` : 'Waiting for device…'}
                        {zone.plant ? ` · ${zone.plant.name}` : ''}
                      </Text>
                    </View>

                    <Text
                      style={[
                        styles.state,
                        {
                          color: relayOn ? theme.colors.accentGreenDeep : theme.colors.textTertiary,
                          fontFamily: fonts.bodyBold,
                        },
                      ]}
                    >
                      {reading ? (relayOn ? 'WATERING' : 'IDLE') : '—'}
                    </Text>
                  </View>

                  <View style={styles.modeRow}>
                    {ZONE_MODES.map((m) => {
                      const active = mode === m.key;
                      return (
                        <TouchableOpacity
                          key={m.key}
                          disabled={busy}
                          activeOpacity={0.85}
                          onPress={() => applyMode(zone.name, m.key)}
                          style={[
                            styles.modeChip,
                            {
                              backgroundColor: active ? theme.colors.accentGreen : theme.colors.surfaceGlass,
                              borderColor: active ? theme.colors.accentGreen : theme.colors.glassBorder,
                            },
                          ]}
                        >
                          <Ionicons
                            name={m.icon}
                            size={14}
                            color={active ? '#fff' : theme.colors.textSecondary}
                          />
                          <Text
                            style={[
                              styles.modeChipText,
                              { color: active ? '#fff' : theme.colors.textSecondary, fontFamily: fonts.bodyBold },
                            ]}
                          >
                            {m.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={[styles.hint, { color: theme.colors.textTertiary, fontFamily: fonts.body }]}>
                    {activeHint}
                  </Text>
                </View>
              </GlassCard>
            );
          })}

          {/* Emergency stop */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() =>
              confirmAction('Emergency stop?', 'This forces every zone OFF immediately.', emergencyStop)
            }
          >
            <GlassCard style={styles.dangerButtonWrap}>
              <View style={[styles.dangerButton, { borderColor: theme.colors.red }]}>
                <Ionicons name="stop-circle-outline" size={20} color={theme.colors.red} />
                <Text style={[styles.dangerButtonText, { color: theme.colors.red, fontFamily: fonts.bodyBold }]}>
                  Emergency Stop — all zones off
                </Text>
              </View>
            </GlassCard>
          </TouchableOpacity>
        </ScrollView>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  eyebrow: { fontSize: 11, letterSpacing: 1.4, marginBottom: 4 },
  title: { fontSize: 28, marginBottom: 6 },
  intro: { fontSize: 12.5, lineHeight: 18, marginBottom: spacing.lg },
  card: { marginBottom: spacing.md },
  cardInner: { padding: spacing.md },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: { fontSize: 15 },
  cardSub: { fontSize: 12.5, marginTop: 2 },
  state: { fontSize: 12 },
  modeRow: { flexDirection: 'row', gap: 6 },
  modeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  modeChipText: { fontSize: 11.5 },
  hint: { fontSize: 11, marginTop: 8 },
  dangerButtonWrap: { marginTop: spacing.sm },
  dangerButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 15,
    borderWidth: 1.5,
    borderRadius: radius.lg,
  },
  dangerButtonText: { fontSize: 14 },
});
