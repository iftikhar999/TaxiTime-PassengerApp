// Import directly from the colors module (not the barrel) to avoid the
// circular dependency: theme/index.ts re-exports useThemeColors, and
// useThemeColors used to import Colors via theme/index.ts → cycle →
// `Colors` resolved as undefined at first call → SettingsScreen crash.
import {Colors} from '../theme/colors';
import {useSettingsStore} from '../store/settingsStore';

/**
 * Returns the active theme palette based on the user's Settings →
 * Dark Mode toggle. Until every screen is migrated to call this, the
 * rest of the app continues to import `Colors.dark` directly and stays
 * dark; screens that import this hook automatically respect the toggle.
 *
 * Migration steps for an existing screen:
 *   1. Replace `import {Colors} …` with `import {useThemeColors} …`
 *   2. Call `const c = useThemeColors();` at the top of the component
 *   3. Replace `Colors.dark.background` → `c.background`, etc.
 *   4. Move StyleSheet.create({}) into the component body so it
 *      regenerates when the palette changes (or use inline styles for
 *      colour-dependent props only).
 */
export const useThemeColors = () => {
  const darkMode = useSettingsStore(s => s.darkMode);
  return darkMode === false ? Colors.light : Colors.dark;
};

export default useThemeColors;
