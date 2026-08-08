// SWaMS Design Tokens — Liquid Glass
// Palette and typography lifted directly from the approved reference:
// Fraunces serif for headings/values (warm, editorial, not "techy"),
// Manrope for everything else. Frosted glass surfaces over a soft
// radial-glow backdrop, green (healthy/moisture) + blue (water) as the
// two primary accents, amber/red reserved for warnings and alerts.

export const fonts = {
  display: 'Fraunces_600Medium',      // headings, greeting
  displaySemibold: 'Fraunces_600Medium',
  value: 'Fraunces_600Medium',        // big stat numbers
  body: 'Manrope_400Regular',
  bodyMedium: 'Manrope_500Medium',
  bodySemibold: 'Manrope_600SemiBold',
  bodyBold: 'Manrope_700Bold',
  bodyExtrabold: 'Manrope_800ExtraBold',
};

const palette = {
  ink: '#10231c',
  inkSoft: '#537265',
  green: '#1f8a5f',
  greenDeep: '#0f5c40',
  blue: '#1f7ab0',
  blueDeep: '#155f8c',
  amber: '#c9862f',
  red: '#c14a42',
};

// Liquid glass is fundamentally a light-surface aesthetic (frosted white
// glass reads as glass; frosted dark glass reads as smoked plastic), so
// "dark mode" here dims the backdrop and glow rather than inverting to
// black glass, keeping the same glassy, sunlit character in both modes.
export const lightTheme = {
  mode: 'light',
  colors: {
    background: '#ffffff',
    glowGreen: 'rgba(31,138,95,0.07)',
    glowBlue: 'rgba(31,122,176,0.06)',
    surfaceGlass: 'rgba(255,255,255,0.72)',
    surfaceGlassStrong: 'rgba(255,255,255,0.88)',
    glassBorder: 'rgba(31,138,95,0.32)',
    glassTint: 'rgba(255,255,255,0.55)',
    textPrimary: palette.ink,
    textSecondary: palette.inkSoft,
    textTertiary: '#8aa196',
    accentGreen: palette.green,
    accentGreenDeep: palette.greenDeep,
    accentBlue: palette.blue,
    accentBlueDeep: palette.blueDeep,
    amber: palette.amber,
    red: palette.red,
    trackBg: 'rgba(15,92,64,0.14)',
    divider: 'rgba(15,60,45,0.10)',
    shadow: 'rgba(15,92,64,0.10)',
    tabBar: 'rgba(255,255,255,0.86)',
    tabInactive: '#9bb0a5',
  },
  palette,
};

export const darkTheme = {
  mode: 'dark',
  colors: {
    background: '#0c1712',
    glowGreen: 'rgba(46,201,141,0.10)',
    glowBlue: 'rgba(76,178,224,0.08)',
    surfaceGlass: 'rgba(24,42,35,0.62)',
    surfaceGlassStrong: 'rgba(28,48,40,0.78)',
    glassBorder: 'rgba(87,201,141,0.28)',
    glassTint: 'rgba(255,255,255,0.06)',
    textPrimary: '#eef6f1',
    textSecondary: '#a8c2b6',
    textTertiary: '#6f8c80',
    accentGreen: '#57c98d',
    accentGreenDeep: '#7fe0ab',
    accentBlue: '#6fc3ea',
    accentBlueDeep: '#8fd4f2',
    amber: '#e8b45f',
    red: '#e88479',
    trackBg: 'rgba(255,255,255,0.10)',
    divider: 'rgba(255,255,255,0.08)',
    shadow: 'rgba(0,0,0,0.35)',
    tabBar: 'rgba(20,36,30,0.86)',
    tabInactive: '#587165',
  },
  palette,
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 };
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };
