import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polyline, Line, Circle, Defs, LinearGradient, Stop, Polygon } from 'react-native-svg';
import { useAppTheme } from '../context/ThemeContext';
import { fonts } from '../theme/theme';

// A minimal, dependency-free line chart: axis-free, gridlines only,
// smoothed nothing (straight segments), with a soft gradient fill under
// the line. Built for the Analytics screen's moisture/temperature trends.
export default function MiniLineChart({ data, valueKey, color, unit = '', height = 160, label }) {
  const { theme } = useAppTheme();
  const width = 300; // scales via viewBox regardless of container width

  if (!data || data.length < 2) {
    return (
      <View style={[styles.empty, { height }]}>
        <Text style={{ color: theme.colors.textTertiary, fontSize: 12.5, textAlign: 'center' }}>
          Not enough history yet — check back in a few minutes.
        </Text>
      </View>
    );
  }

  const values = data.map((d) => d[valueKey]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const padTop = 16;
  const padBottom = 16;
  const chartH = height - padTop - padBottom;

  const points = data.map((d, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = padTop + chartH - ((d[valueKey] - min) / range) * chartH;
    return [x, y];
  });

  const linePoints = points.map(([x, y]) => `${x},${y}`).join(' ');
  const fillPoints = `0,${height} ${linePoints} ${width},${height}`;
  const gradId = `chart-grad-${valueKey}`;
  const last = values[values.length - 1];

  return (
    <View>
      {label && (
        <View style={styles.headerRow}>
          <Text style={[styles.label, { color: theme.colors.textPrimary, fontFamily: fonts.bodySemibold }]}>
            {label}
          </Text>
          <Text style={[styles.lastValue, { color, fontFamily: fonts.value }]}>
            {last.toFixed(1)}
            <Text style={{ fontSize: 11, fontFamily: fonts.body }}>{unit}</Text>
          </Text>
        </View>
      )}
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={color} stopOpacity={0.28} />
            <Stop offset="100%" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Line x1={0} y1={padTop} x2={width} y2={padTop} stroke={theme.colors.trackBg} strokeWidth={1} />
        <Line x1={0} y1={height - padBottom} x2={width} y2={height - padBottom} stroke={theme.colors.trackBg} strokeWidth={1} />
        <Polygon points={fillPoints} fill={`url(#${gradId})`} />
        <Polyline points={linePoints} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={points[points.length - 1][0]} cy={points[points.length - 1][1]} r={4} fill={color} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { justifyContent: 'center', alignItems: 'center' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 },
  label: { fontSize: 13.5 },
  lastValue: { fontSize: 16 },
});
