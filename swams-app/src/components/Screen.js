import React from 'react';
import { View, Platform, StatusBar } from 'react-native';

// A deliberately simple replacement for SafeAreaView. Some Android
// OEM skins (MIUI, ColorOS, etc.) have historically reported broken or
// zero-value insets through react-native-safe-area-context, which can
// cause SafeAreaView's children to render with zero effective height —
// visually identical to nothing rendering at all. This sidesteps that
// entire class of bug by using a fixed, predictable top padding instead
// of a runtime-computed one.
export default function Screen({ children, style }) {
  const topPadding = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 47;

  return <View style={[{ flex: 1, paddingTop: topPadding }, style]}>{children}</View>;
}
