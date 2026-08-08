import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { useAppTheme } from '../context/ThemeContext';
import { radius } from '../theme/theme';

// Mirrors the reference's `.glass` class: blurred backdrop, translucent
// white (or dark) fill, a faint green-tinted border, and a soft shadow.
// Real BlurView is iOS-only here — Android's blur support varies enough
// across devices/GPU drivers to sometimes render blank with no visible
// error, which isn't worth the risk for a look the translucent background
// color already approximates reasonably well on its own.
export default function GlassCard({ children, style, intensity = 40 }) {
  const { theme } = useAppTheme();

  return (
    <View
      style={[
        styles.wrap,
        {
          borderColor: theme.colors.glassBorder,
          backgroundColor: theme.colors.surfaceGlass,
          shadowColor: theme.colors.shadow,
        },
        style,
      ]}
    >
      {Platform.OS === 'ios' && (
        <BlurView
          intensity={intensity}
          tint={theme.mode === 'dark' ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 18,
    elevation: 3,
  },
  content: {
    // Let content size naturally
  },
});
