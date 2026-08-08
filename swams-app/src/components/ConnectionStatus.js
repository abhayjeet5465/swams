import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Screen from './Screen';
import { useAppTheme } from '../context/ThemeContext';
import { fonts, spacing, radius } from '../theme/theme';
import GlassBackground from './GlassBackground';
import GlassCard from './GlassCard';
import { API_URL } from '../data/api';

// Every screen that depends on live data shows this instead of returning
// null while waiting. A blank screen with no explanation is indistinguishable
// from a crash — this makes the actual problem (and the exact URL being
// used) visible immediately.
export default function ConnectionStatus() {
  const { theme } = useAppTheme();

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <Screen style={styles.safe}>
        <View style={styles.center}>
          <GlassCard style={styles.card}>
            <View style={styles.inner}>
              <Ionicons name="cloud-offline-outline" size={28} color={theme.colors.amber} />
              <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: fonts.display }]}>
                Can't reach the backend
              </Text>
              <Text style={[styles.urlLabel, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
                Trying to connect to:
              </Text>
              <Text style={[styles.url, { color: theme.colors.accentBlueDeep, fontFamily: fonts.bodyBold }]}>
                {API_URL}
              </Text>

              <View style={[styles.checklist, { borderTopColor: theme.colors.divider }]}>
                <ChecklistItem theme={theme} text="Is the backend running? (npm run dev in swams-web)" />
                <ChecklistItem theme={theme} text="Is your phone on the SAME WiFi network as your computer?" />
                <ChecklistItem theme={theme} text="Does EXPO_PUBLIC_API_URL in .env match your computer's current LAN IP?" />
                <ChecklistItem theme={theme} text="Try opening the URL above in your phone's browser — if it doesn't load there either, it's a network issue, not this app." />
              </View>
            </View>
          </GlassCard>
        </View>
      </Screen>
    </View>
  );
}

function ChecklistItem({ theme, text }) {
  return (
    <View style={styles.checkRow}>
      <Text style={{ color: theme.colors.textTertiary, fontSize: 13 }}>•</Text>
      <Text style={[styles.checkText, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  card: {},
  inner: { padding: spacing.lg, alignItems: 'center' },
  title: { fontSize: 19, marginTop: 12, marginBottom: 10, textAlign: 'center' },
  urlLabel: { fontSize: 12, marginBottom: 2 },
  url: { fontSize: 14, marginBottom: 16, textAlign: 'center' },
  checklist: { width: '100%', borderTopWidth: 1, paddingTop: 14, gap: 10 },
  checkRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  checkText: { fontSize: 12.5, lineHeight: 18, flex: 1 },
});
