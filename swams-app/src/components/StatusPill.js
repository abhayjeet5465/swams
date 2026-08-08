import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { fonts, radius, spacing } from '../theme/theme';

export default function StatusPill({ label, active, activeColor, inactiveLabel, pulse = false }) {
  const { theme } = useAppTheme();
  const color = active ? activeColor || theme.colors.accentGreenDeep : theme.colors.textTertiary;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!active || !pulse) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 2.4, duration: 1000, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 0, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  return (
    <View style={[styles.pill, { borderColor: color + '55', backgroundColor: color + '14' }]}>
      <View style={styles.dotWrap}>
        {active && pulse && (
          <Animated.View
            style={[
              styles.pulseDot,
              { backgroundColor: color, transform: [{ scale }], opacity: scale.interpolate({ inputRange: [1, 2.4], outputRange: [0.55, 0] }) },
            ]}
          />
        )}
        <View style={[styles.dot, { backgroundColor: color }]} />
      </View>
      <Text style={[styles.text, { color, fontFamily: fonts.bodyBold }]}>
        {active ? label : inactiveLabel || label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  dotWrap: {
    width: 8,
    height: 8,
    marginRight: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pulseDot: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  text: {
    fontSize: 11.5,
  },
});
