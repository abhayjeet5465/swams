import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAppTheme } from '../context/ThemeContext';
import { fonts } from '../theme/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// A circular gauge that reads as "liquid rising" rather than a generic
// progress ring — the fill gradient runs green (healthy/low) to blue
// (saturated/full), echoing the reference's green+blue accent pairing.
export default function WaterGauge({ value = 0, size = 120, strokeWidth = 10, label, unit = '%' }) {
  const { theme } = useAppTheme();
  const anim = useRef(new Animated.Value(0)).current;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: value,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [value]);

  const strokeDashoffset = anim.interpolate({
    inputRange: [0, 100],
    outputRange: [circumference, 0],
  });

  return (
    <View style={{ width: size, alignItems: 'center' }}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="gaugeFill" x1="0%" y1="100%" x2="0%" y2="0%">
            <Stop offset="0%" stopColor={theme.colors.accentGreen} />
            <Stop offset="100%" stopColor={theme.colors.accentBlue} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.colors.trackBg}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#gaugeFill)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          fill="none"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={[styles.center, { width: size, height: size }]} pointerEvents="none">
        <Text style={[styles.value, { color: theme.colors.textPrimary, fontFamily: fonts.value }]}>
          {Math.round(value)}
          <Text style={[styles.unit, { color: theme.colors.textSecondary, fontFamily: fonts.bodyMedium }]}>{unit}</Text>
        </Text>
      </View>
      {label ? (
        <Text style={[styles.label, { color: theme.colors.textSecondary, fontFamily: fonts.bodySemibold }]}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    position: 'absolute',
    top: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  value: {
    fontSize: 23,
  },
  unit: {
    fontSize: 13,
  },
  label: {
    marginTop: 8,
    fontSize: 12.5,
    textAlign: 'center',
  },
});
