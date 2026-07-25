export {Colors} from './colors';
export type {ThemeColors} from './colors';
export {Typography} from './typography';
export {Spacing, BorderRadius, Shadows} from './spacing';
// Hook that returns the active palette based on the user's Settings
// → Dark Mode toggle. Screens that import { useThemeColors } from
// '../theme' automatically follow the toggle; screens still importing
// `Colors.dark.X` directly stay dark until migrated.
export {useThemeColors} from '../hooks/useThemeColors';
