import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../context/ThemeContext';
import { fonts, spacing, radius } from '../theme/theme';
import GlassCard from './GlassCard';

const TONES = {
  green: { chip: 'accentGreen', chipBg: 'rgba(31,138,95,0.12)', border: 'rgba(31,138,95,0.30)' },
  blue: { chip: 'accentBlue', chipBg: 'rgba(31,122,176,0.12)', border: 'rgba(31,122,176,0.30)' },
  amber: { chip: 'amber', chipBg: 'rgba(201,134,47,0.14)', border: 'rgba(201,134,47,0.30)' },
  red: { chip: 'red', chipBg: 'rgba(193,74,66,0.14)', border: 'rgba(193,74,66,0.30)' },
};

export default function SensorCard({ icon, label, value, unit, statusText, tone = 'green', percent }) {
  const { theme } = useAppTheme();
  const t = TONES[tone] || TONES.green;
  const chipColor = theme.colors[t.chip];

  return (
    <GlassCard style={styles.card}>
      <View style={styles.inner}>
        <View style={[styles.iconWrap, { backgroundColor: t.chipBg, borderColor: t.border }]}>
          <Ionicons name={icon} size={17} color={chipColor} />
        </View>
        <Text style={[styles.label, { color: theme.colors.textSecondary, fontFamily: fonts.bodySemibold }]}>
          {label}
        </Text>
        <Text style={[styles.value, { color: theme.colors.textPrimary, fontFamily: fonts.value }]}>
          {value}
          <Text style={[styles.unit, { fontFamily: fonts.bodyMedium, color: theme.colors.textTertiary }]}> {unit}</Text>
        </Text>
        {statusText ? (
          <Text style={[styles.status, { color: theme.colors.accentGreenDeep, fontFamily: fonts.bodyBold }]}>
            {statusText}
          </Text>
        ) : null}
        {typeof percent === 'number' ? (
          <View style={[styles.track, { backgroundColor: theme.colors.trackBg }]}>
            <View
              style={[
                styles.fill,
                { width: `${Math.max(0, Math.min(100, percent))}%`, backgroundColor: chipColor },
              ]}
            />
          </View>
        ) : null}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    flexBasis: '48%',
    marginBottom: spacing.md,
  },
  inner: {
    padding: spacing.md,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: 12,
    marginBottom: 4,
  },
  value: {
    fontSize: 21,
  },
  unit: {
    fontSize: 12,
  },
  status: {
    fontSize: 10.5,
    marginTop: 2,
    letterSpacing: 0.2,
  },
  track: {
    height: 6,
    borderRadius: 8,
    marginTop: 10,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 8,
  },
});
