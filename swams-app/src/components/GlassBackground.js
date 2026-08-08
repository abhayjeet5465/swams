import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import { useAppTheme } from '../context/ThemeContext';

const { width, height } = Dimensions.get('window');

// Recreates the CSS `radial-gradient(...)` bloom from the reference file:
// a soft green glow top-left, a soft blue glow top-right, over a plain
// background. Sits absolutely behind screen content.
export default function GlassBackground() {
  const { theme } = useAppTheme();

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.background }]} pointerEvents="none">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="glowGreen" cx="8%" cy="0%" r="55%">
            <Stop offset="0%" stopColor={theme.colors.glowGreen} stopOpacity={1} />
            <Stop offset="100%" stopColor={theme.colors.glowGreen} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="glowBlue" cx="95%" cy="12%" r="50%">
            <Stop offset="0%" stopColor={theme.colors.glowBlue} stopOpacity={1} />
            <Stop offset="100%" stopColor={theme.colors.glowBlue} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#glowGreen)" />
        <Rect x={0} y={0} width={width} height={height} fill="url(#glowBlue)" />
      </Svg>
    </View>
  );
}
