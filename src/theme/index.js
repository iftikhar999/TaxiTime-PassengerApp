// Import all theme modules
import colors from './colors';
import typography from './typography';
import layoutModule from './layout';

// Extract layout exports
const { spacing, borderRadius, shadows, layout, animations } = layoutModule;

// Re-export everything for named imports
export { colors, typography, spacing, borderRadius, shadows, layout, animations };

// Export theme object for default import
const theme = {
  colors,
  typography,
  spacing,
  borderRadius,
  shadows,
  layout,
  animations,
};

export default theme;