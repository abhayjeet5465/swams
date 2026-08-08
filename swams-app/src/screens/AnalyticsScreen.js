import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import Screen from '../components/Screen';
import { useAppTheme } from '../context/ThemeContext';
import { fonts, spacing, radius } from '../theme/theme';
import GlassBackground from '../components/GlassBackground';
import GlassCard from '../components/GlassCard';
import SensorCard from '../components/SensorCard';
import MiniLineChart from '../components/MiniLineChart';
import { api } from '../data/api';

const RANGES = [
  { key: 'day', label: 'Last 24h' },
  { key: 'week', label: 'Last 7 days' },
  { key: 'month', label: 'Last 30 days' },
];

export default function AnalyticsScreen() {
  const { theme } = useAppTheme();
  const [summary, setSummary] = useState(null);
  const [range, setRange] = useState('day');
  const [history, setHistory] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const loadSummary = () => api.getAnalyticsSummary().then(setSummary).catch(() => setError(true));
  const loadHistory = () => api.getHistory(range).then(setHistory).catch(() => setHistory([]));

  useEffect(() => {
    loadSummary();
  }, []);

  useEffect(() => {
    loadHistory();
  }, [range]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadSummary(), loadHistory()]);
    setRefreshing(false);
  };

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
          <Text style={[styles.eyebrow, { color: theme.colors.accentBlueDeep, fontFamily: fonts.bodyBold }]}>
            INSIGHTS
          </Text>
          <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: fonts.display }]}>
            Analytics
          </Text>
          <Text style={[styles.sub, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
            Water usage, trends, and system performance
          </Text>

          {error && (
            <GlassCard style={styles.card}>
              <Text style={{ fontSize: 13, color: theme.colors.textPrimary, padding: spacing.md }}>
                Couldn't load analytics from the backend. Is it running?
              </Text>
            </GlassCard>
          )}

          <View style={styles.grid}>
            <SensorCard icon="calendar-outline" label="Today" value={summary?.dailyLiters ?? '—'} unit="L used" tone="blue" />
            <SensorCard icon="calendar-clear-outline" label="This Week" value={summary?.weeklyLiters ?? '—'} unit="L used" tone="blue" />
            <SensorCard icon="calendar-number-outline" label="This Month" value={summary?.monthlyLiters ?? '—'} unit="L used" tone="blue" />
            <SensorCard icon="time-outline" label="Pump Runtime" value={summary?.pumpRuntimeMinutes ?? '—'} unit="min (30d)" tone="amber" />
            <SensorCard icon="leaf-outline" label="Water Saved" value={summary?.waterSavedLiters ?? '—'} unit="L vs. fixed" tone="green" />
          </View>

          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary, fontFamily: fonts.bodyBold }]}>
            TRENDS
          </Text>

          <View style={styles.rangeRow}>
            {RANGES.map((r) => {
              const active = range === r.key;
              return (
                <TouchableOpacity key={r.key} onPress={() => setRange(r.key)} activeOpacity={0.85}>
                  <View
                    style={[
                      styles.rangeChip,
                      {
                        backgroundColor: active ? theme.colors.accentGreen : theme.colors.surfaceGlass,
                        borderColor: active ? theme.colors.accentGreen : theme.colors.glassBorder,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? '#fff' : theme.colors.textSecondary, fontSize: 12.5, fontFamily: fonts.bodyBold }}>
                      {r.label}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <GlassCard style={styles.chartCard}>
            <View style={styles.chartInner}>
              <MiniLineChart
                data={history}
                valueKey="soilMoisture"
                color={theme.colors.accentBlue}
                unit="%"
                label="Soil Moisture Trend"
              />
            </View>
          </GlassCard>

          <GlassCard style={styles.chartCard}>
            <View style={styles.chartInner}>
              <MiniLineChart
                data={history}
                valueKey="temperature"
                color={theme.colors.amber}
                unit="°C"
                label="Temperature Trend"
              />
            </View>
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
  sub: { fontSize: 13, marginBottom: spacing.lg },
  card: { marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  sectionLabel: { fontSize: 11.5, letterSpacing: 1, marginBottom: spacing.sm, marginTop: spacing.xs },
  rangeRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.md },
  rangeChip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1.5 },
  chartCard: { marginBottom: spacing.md },
  chartInner: { padding: spacing.md },
});
