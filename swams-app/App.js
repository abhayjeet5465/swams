import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { enableScreens } from 'react-native-screens';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';

// react-native-screens' native optimization (each tab/stack screen becomes
// a real native ViewController/Fragment instead of a plain View) is a
// known, specific cause of screens rendering blank on certain Android
// GPU/OEM-skin combinations, independent of whether package versions
// match. Disabling it trades a little navigation performance for
// guaranteed-correct rendering — worth it if you're hitting this.
enableScreens(false);
import { useFonts, Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { useFonts as useFonts2, Fraunces_500Medium, Fraunces_600Medium } from '@expo-google-fonts/fraunces';
import { ThemeProvider, useAppTheme } from './src/context/ThemeContext';
import BottomTabs from './src/navigation/BottomTabs';
import ErrorBoundary from './src/components/ErrorBoundary';

function Root() {
  const { theme } = useAppTheme();

  const navTheme = {
    ...(theme.mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme.mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: theme.colors.background,
      card: theme.colors.tabBar,
      border: theme.colors.glassBorder,
      text: theme.colors.textPrimary,
      primary: theme.colors.accentGreenDeep,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <BottomTabs />
    </NavigationContainer>
  );
}

export default function App() {
  // Load custom fonts, but never block the app on them. If the fetch is
  // slow, offline, or fails for any reason, the app renders immediately
  // with system fallback fonts instead of a stuck splash screen.
  useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  useFonts2({
    Fraunces_500Medium,
    Fraunces_600Medium,
  });

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <Root />
        </ThemeProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
