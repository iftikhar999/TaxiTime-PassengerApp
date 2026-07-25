// Internal palette definitions — `Colors.dark` and `Colors.light` are
// proxied below so existing screens can keep importing `Colors.dark.X`
// while the actual values flip with the user's Settings → Dark Mode
// toggle. Inline color usages (Icon color, Switch trackColor, View
// backgroundColor literal) re-evaluate every render and respect the
// toggle without a code change. StyleSheets are computed once at
// module load and DO NOT flip — those screens still need migration to
// useThemeColors() for full reactivity.
const _Palettes = {
  dark: {
    background: '#0F172A',
    surface: '#1E293B',
    surfaceElevated: '#334155',
    primary: '#3B82F6',
    primaryDark: '#2563EB',
    primaryLight: '#60A5FA',
    text: '#FFFFFF',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    border: '#334155',
    success: '#22C55E',
    warning: '#EAB308',
    error: '#EF4444',
    overlay: 'rgba(15, 23, 42, 0.8)',
    card: '#1E293B',
    inputBg: '#1E293B',
    tabBar: '#0F172A',
    tabBarBorder: '#1E293B',
    statusBar: '#0F172A',
  },
  light: {
    background: '#FFFFFF',
    surface: '#F8FAFC',
    surfaceElevated: '#F1F5F9',
    primary: '#3B82F6',
    primaryDark: '#2563EB',
    primaryLight: '#60A5FA',
    text: '#0F172A',
    textSecondary: '#64748B',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
    success: '#22C55E',
    warning: '#EAB308',
    error: '#EF4444',
    overlay: 'rgba(0, 0, 0, 0.5)',
    card: '#FFFFFF',
    inputBg: '#F1F5F9',
    tabBar: '#FFFFFF',
    tabBarBorder: '#E2E8F0',
    statusBar: '#FFFFFF',
  },
} as const;

// Pins (same in both palettes)
const _Pins = {
  pickup: '#22C55E',
  dropoff: '#EF4444',
  stop: '#EAB308',
  driver: '#3B82F6',
  current: '#3B82F6',
} as const;

// Module-level setting indicator — set by the boot subscriber in
// App.tsx whenever the user's `darkMode` setting changes. Inline
// `Colors.dark.X` reads pick up this value live.
let _isDarkMode = true;
export const setColorMode = (isDark: boolean) => { _isDarkMode = isDark; };

// Active palette — chooses dark or light based on the live setting.
const _activePalette = () => (_isDarkMode ? _Palettes.dark : _Palettes.light);

// Proxy that exposes legacy `Colors.dark.X` reads but routes through
// `_activePalette()`. Existing screens keep working without a single
// import change; their inline color usages now flip with the toggle.
const _legacyDarkProxy = new Proxy({}, {
  get(_t, prop: string) { return (_activePalette() as any)[prop]; },
}) as typeof _Palettes.dark;

export const Colors = {
  // Active palette (live — flips with the user's Settings toggle).
  // New code should prefer this. Legacy `Colors.dark` still works
  // because of the proxy below.
  get theme() { return _activePalette(); },
  // Legacy entry point. Kept as a Proxy so existing screens that
  // hard-coded `Colors.dark.X` automatically flip with the toggle for
  // inline color usages. StyleSheets snapshot at module load and
  // need migration to useThemeColors() for full reactivity.
  dark: _legacyDarkProxy,
  light: _Palettes.light,
  pin: _Pins,
};

export type ThemeColors = typeof _Palettes.dark;
