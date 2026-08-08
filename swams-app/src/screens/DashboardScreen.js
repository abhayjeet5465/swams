import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../components/Screen';
import { useAppTheme } from '../context/ThemeContext';
import { fonts, spacing, radius } from '../theme/theme';
import GlassBackground from '../components/GlassBackground';
import GlassCard from '../components/GlassCard';
import WaterGauge from '../components/WaterGauge';
import SensorCard from '../components/SensorCard';
import StatusPill from '../components/StatusPill';
import ConnectionStatus from '../components/ConnectionStatus';
import {
  subscribeByZone,
  subscribeConnectionStatus,
  getAiRecommendation,
  getZones,
} from '../data/sensorService';

const MODE_LABEL = { auto: 'Auto', on: 'Forced ON', off: 'Forced OFF' };

export default function DashboardScreen() {
  const { theme, toggle } = useAppTheme();
  const [byZone, setByZone] = useState({});
  const [modes, setModes] = useState({});
  const [connected, setConnected] = useState(false);
  const [zones, setZones] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const unsub = subscribeByZone(setByZone, setModes);
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = subscribeConnectionStatus(setConnected);
    return unsub;
  }, []);

  useEffect(() => {
    getZones().then(setZones).catch(() => {});
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await getZones().then(setZones).catch(() => {});
    setRefreshing(false);
  };

  // Temperature, humidity, rain and flow come from single shared sensors
  // on the device, so any zone's reading carries the same values.
  const shared =
    Object.values(byZone).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null;

  if (!shared) return <ConnectionStatus />;

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <Screen style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accentGreen} />
          }
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={[styles.eyebrow, { color: theme.colors.accentBlueDeep, fontFamily: fonts.bodyBold }]}>
                SMART WATER MANAGEMENT
              </Text>
              <View style={styles.greetingRow}>
                <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: fonts.display }]}>
                  Dashboard
                </Text>
                <Ionicons name="sunny-outline" size={22} color={theme.colors.amber} />
              </View>
              <Text style={[styles.sub, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
                {zones.length} zones · live conditions
              </Text>
            </View>
            <TouchableOpacity onPress={toggle}>
              <GlassCard style={styles.themeToggle}>
                <View style={styles.themeToggleInner}>
                  <Ionicons
                    name={theme.mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
                    size={17}
                    color={theme.colors.textPrimary}
                  />
                </View>
              </GlassCard>
            </TouchableOpacity>
          </View>

          {/* Status row */}
          <View style={styles.pillRow}>
            <StatusPill
              label="Online"
              inactiveLabel="Wi-Fi offline"
              active={shared.wifiConnected}
              activeColor={theme.colors.accentGreenDeep}
              pulse
            />
            <StatusPill
              label="System healthy"
              inactiveLabel="System fault"
              active={shared.systemHealth === 'good'}
              activeColor={theme.colors.accentGreenDeep}
            />
            <StatusPill
              label="Live"
              inactiveLabel="Reconnecting…"
              active={connected}
              activeColor={theme.colors.accentBlueDeep}
              pulse
            />
          </View>

          {/* Shared environment sensors — one DHT22, rain sensor and flow
              meter serve all zones, so these are shown once. */}
          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary, fontFamily: fonts.bodyBold }]}>
            ENVIRONMENT
          </Text>
          <View style={styles.grid}>
            <SensorCard
              icon="thermometer-outline"
              label="Temperature"
              value={shared.temperature.toFixed(1)}
              unit="°C"
              statusText="Normal"
              percent={(shared.temperature / 45) * 100}
              tone="amber"
            />
            <SensorCard
              icon="water-outline"
              label="Humidity"
              value={shared.humidity.toFixed(0)}
              unit="%"
              statusText="Excellent"
              percent={shared.humidity}
              tone="green"
            />
            <SensorCard
              icon="rainy-outline"
              label="Rain"
              value={shared.rain ? 'Detected' : 'Clear'}
              unit=""
              statusText={shared.rain ? 'Auto watering blocked' : 'No rain expected'}
              tone={shared.rain ? 'amber' : 'green'}
            />
            <SensorCard
              icon="speedometer-outline"
              label="Flow Rate"
              value={shared.flowRate.toFixed(1)}
              unit="L/min"
              statusText={shared.flowRate > 0.1 ? 'Flowing' : 'Idle'}
              percent={(shared.flowRate / 12) * 100}
              tone="blue"
            />
          </View>

          {/* Per-zone */}
          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary, fontFamily: fonts.bodyBold }]}>
            ZONES
          </Text>

          {zones.length === 0 && (
            <GlassCard style={styles.zoneCard}>
              <View style={styles.zoneInner}>
                <Text style={[styles.noPlantText, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
                  No zones yet — add them on the website's Settings → My Garden page.
                </Text>
              </View>
            </GlassCard>
          )}

          {zones.map((zone) => {
            const reading = byZone[zone.name];
            const plant = zone.plant || null;
            const mode = modes[zone.name] || 'auto';

            if (!reading) {
              return (
                <GlassCard key={zone._id} style={styles.zoneCard}>
                  <View style={styles.zoneInner}>
                    <Text style={[styles.zoneName, { color: theme.colors.textPrimary, fontFamily: fonts.bodyBold }]}>
                      {zone.name}
                    </Text>
                    <Text style={[styles.plantDesc, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
                      No readings yet — waiting for the device to report this zone.
                    </Text>
                  </View>
                </GlassCard>
              );
            }

            const ai = getAiRecommendation(reading, plant);

            return (
              <GlassCard key={zone._id} style={styles.zoneCard}>
                <View style={styles.zoneRow}>
                  <WaterGauge value={reading.soilMoisture} label="Soil" size={92} />

                  <View style={{ flex: 1 }}>
                    <View style={styles.zoneTitleRow}>
                      <Text style={[styles.zoneName, { color: theme.colors.textPrimary, fontFamily: fonts.bodyBold }]}>
                        {zone.name}
                      </Text>
                      <StatusPill
                        label="Watering"
                        inactiveLabel="Idle"
                        active={reading.pumpOn}
                        activeColor={theme.colors.accentBlueDeep}
                        pulse={reading.pumpOn}
                      />
                    </View>

                    {mode !== 'auto' && (
                      <Text style={[styles.forcedTag, { color: theme.colors.amber, fontFamily: fonts.bodyBold }]}>
                        {MODE_LABEL[mode]}
                      </Text>
                    )}

                    <Text style={[styles.plantDesc, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
                      {plant
                        ? `${plant.icon} ${plant.name} · ideal ${plant.idealMoistureMin}–${plant.idealMoistureMax}%`
                        : 'No plant assigned — using a generic 55% threshold.'}
                    </Text>

                    {ai && (
                      <Text style={[styles.aiText, { color: theme.colors.textPrimary, fontFamily: fonts.body }]}>
                        <Text style={{ color: theme.colors.accentBlueDeep, fontFamily: fonts.bodyBold }}>✨ AI </Text>
                        {ai.explanation}
                      </Text>
                    )}
                  </View>
                </View>
              </GlassCard>
            );
          })}
        </ScrollView>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  eyebrow: { fontSize: 11, letterSpacing: 1.4, marginBottom: 4 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 28 },
  sub: { fontSize: 13, marginTop: 3 },
  themeToggle: { width: 40, height: 40 },
  themeToggleInner: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  pillRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.lg, flexWrap: 'wrap' },
  sectionLabel: { fontSize: 11.5, letterSpacing: 1, marginBottom: spacing.sm, marginTop: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  zoneCard: { marginBottom: spacing.md },
  zoneInner: { padding: spacing.md },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  zoneTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  zoneName: { fontSize: 15 },
  forcedTag: { fontSize: 11, marginTop: 4 },
  plantDesc: { fontSize: 12, marginTop: 4, lineHeight: 17 },
  aiText: { fontSize: 12, lineHeight: 17, marginTop: 6 },
  noPlantText: { fontSize: 13, lineHeight: 19 },
});
