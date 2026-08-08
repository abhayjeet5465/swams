import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import Screen from '../components/Screen';
import { useAppTheme } from '../context/ThemeContext';
import { fonts, spacing, radius } from '../theme/theme';
import GlassBackground from '../components/GlassBackground';
import GlassCard from '../components/GlassCard';
import GardenManagerMobile from '../components/GardenManagerMobile';
import ConnectionStatus from '../components/ConnectionStatus';
import { api } from '../data/api';

const NOTIF_LABELS = {
  soilDry: 'Soil becomes dry',
  wateringStart: 'Watering starts',
  wateringComplete: 'Watering completes',
  rainDetected: 'Rain detected',
  tankEmpty: 'Tank is empty',
  pumpFault: 'Pump fault occurs',
  leakDetected: 'Water leak detected',
  wifiDisconnect: 'Wi-Fi disconnects',
  highTemperature: 'High temperature detected',
};

function Toggle({ active, onPress, theme }) {
  return (
    <TouchableOpacity
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={[
        styles.toggleChip,
        {
          backgroundColor: active ? theme.colors.accentGreen : theme.colors.surfaceGlassStrong,
          borderColor: active ? theme.colors.accentGreen : theme.colors.glassBorder,
        },
      ]}
    >
      <Text style={{ color: active ? '#fff' : theme.colors.textSecondary, fontFamily: fonts.bodyBold, fontSize: 11.5 }}>
        {active ? 'On' : 'Off'}
      </Text>
    </TouchableOpacity>
  );
}

export default function SettingsScreen() {
  const { theme, darkMode, toggle } = useAppTheme();
  const [settings, setSettings] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api.getSettings().then(setSettings).catch(() => setFailed(true));
  }, []);

  const save = async (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    try {
      await api.updateSettings(patch);
      setSavedAt(new Date());
    } catch {
      // keep optimistic UI; backend may be offline
    }
  };

  const toggleNotification = (key) => {
    save({ notifications: { ...settings.notifications, [key]: !settings.notifications[key] } });
  };

  if (!settings) {
    if (failed) return <ConnectionStatus />;
    return (
      <View style={{ flex: 1 }}>
        <GlassBackground />
        <Screen style={styles.safe}>
          <Text style={{ color: theme.colors.textSecondary, padding: spacing.lg }}>Loading…</Text>
        </Screen>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <Screen style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={[styles.eyebrow, { color: theme.colors.accentBlueDeep, fontFamily: fonts.bodyBold }]}>
            PREFERENCES
          </Text>
          <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: fonts.display }]}>Settings</Text>
          <Text style={[styles.sub, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
            {savedAt ? `Saved ${savedAt.toLocaleTimeString()}` : 'Changes save automatically'}
          </Text>

          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary, fontFamily: fonts.bodyBold }]}>
            APPEARANCE
          </Text>
          <GlassCard style={styles.card}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.colors.textPrimary, fontFamily: fonts.bodyBold }]}>Dark Mode</Text>
                <Text style={[styles.rowSub, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
                  Switch between light and dark themes
                </Text>
              </View>
              <Toggle active={darkMode} onPress={toggle} theme={theme} />
            </View>
          </GlassCard>

          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary, fontFamily: fonts.bodyBold }]}>
            UNITS
          </Text>
          <GlassCard style={styles.card}>
            <View style={[styles.row, { gap: 8 }]}>
              {['metric', 'imperial'].map((u) => (
                <TouchableOpacity
                  key={u}
                  onPress={() => save({ units: u })}
                  style={[
                    styles.unitChip,
                    {
                      backgroundColor: settings.units === u ? theme.colors.accentGreen : theme.colors.surfaceGlassStrong,
                      borderColor: settings.units === u ? theme.colors.accentGreen : theme.colors.glassBorder,
                    },
                  ]}
                >
                  <Text style={{ color: settings.units === u ? '#fff' : theme.colors.textSecondary, fontFamily: fonts.bodyBold, fontSize: 12.5 }}>
                    {u === 'metric' ? '°C · Liters' : '°F · Gallons'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </GlassCard>

          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary, fontFamily: fonts.bodyBold }]}>
            IRRIGATION
          </Text>
          <GlassCard style={styles.card}>
            <Text style={[styles.rowTitle, { color: theme.colors.textPrimary, fontFamily: fonts.bodyBold, marginBottom: 2 }]}>
              Moisture Threshold — {settings.moistureThreshold}%
            </Text>
            <Text style={[styles.rowSub, { color: theme.colors.textSecondary, fontFamily: fonts.body, marginBottom: 8 }]}>
              Automatic mode waters when soil moisture drops below this level
            </Text>
            <Slider
              minimumValue={10}
              maximumValue={70}
              step={1}
              value={settings.moistureThreshold}
              minimumTrackTintColor={theme.colors.accentGreen}
              onValueChange={(v) => setSettings({ ...settings, moistureThreshold: v })}
              onSlidingComplete={(v) => save({ moistureThreshold: v })}
            />
          </GlassCard>

          <GlassCard style={styles.card}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.colors.textPrimary, fontFamily: fonts.bodyBold }]}>Holiday Mode</Text>
                <Text style={[styles.rowSub, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
                  Pause all scheduled irrigation
                </Text>
              </View>
              <Toggle active={settings.holidayMode} onPress={() => save({ holidayMode: !settings.holidayMode })} theme={theme} />
            </View>
          </GlassCard>

          <GlassCard style={styles.card}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.colors.textPrimary, fontFamily: fonts.bodyBold }]}>Rain Delay</Text>
                <Text style={[styles.rowSub, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
                  Skip watering automatically when rain is detected
                </Text>
              </View>
              <Toggle active={settings.rainDelay} onPress={() => save({ rainDelay: !settings.rainDelay })} theme={theme} />
            </View>
          </GlassCard>

          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary, fontFamily: fonts.bodyBold }]}>
            MY GARDEN
          </Text>
          <GardenManagerMobile />

          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary, fontFamily: fonts.bodyBold }]}>
            NOTIFICATIONS
          </Text>
          <GlassCard style={styles.card}>
            {Object.entries(NOTIF_LABELS).map(([key, label], i) => (
              <View
                key={key}
                style={[styles.notifRow, i > 0 && { borderTopWidth: 1, borderTopColor: theme.colors.divider }]}
              >
                <Text style={{ fontSize: 13, color: theme.colors.textPrimary, fontFamily: fonts.body, flex: 1 }}>{label}</Text>
                <Toggle active={settings.notifications[key]} onPress={() => toggleNotification(key)} theme={theme} />
              </View>
            ))}
          </GlassCard>
        </ScrollView>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  eyebrow: { fontSize: 11, letterSpacing: 1.4, marginBottom: 4 },
  title: { fontSize: 28, marginBottom: 2 },
  sub: { fontSize: 12.5, marginBottom: spacing.lg },
  sectionLabel: { fontSize: 11.5, letterSpacing: 1, marginBottom: spacing.sm, marginTop: spacing.xs },
  card: { marginBottom: spacing.md, padding: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowTitle: { fontSize: 14 },
  rowSub: { fontSize: 12, marginTop: 2 },
  unitChip: { flex: 1, paddingVertical: 10, borderRadius: radius.sm, borderWidth: 1.5, alignItems: 'center' },
  toggleChip: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1.5 },
  notifRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
});
