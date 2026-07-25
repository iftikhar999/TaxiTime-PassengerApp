import React from 'react';
import {TouchableOpacity, Text, StyleSheet} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';

interface ChipProps {
  label: string;
  icon?: string;
  selected?: boolean;
  onPress?: () => void;
}

export const Chip: React.FC<ChipProps> = ({label, icon, selected = false, onPress}) => (
  <TouchableOpacity
    style={[styles.chip, selected && styles.selected]}
    onPress={onPress}
    activeOpacity={0.7}>
    {icon && (
      <Icon
        name={icon}
        size={16}
        color={selected ? '#FFF' : Colors.dark.textSecondary}
        style={styles.icon}
      />
    )}
    <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    marginRight: Spacing.sm,
  },
  selected: {backgroundColor: Colors.dark.primary, borderColor: Colors.dark.primary},
  icon: {marginRight: Spacing.xs},
  label: {...Typography.labelMedium, color: Colors.dark.textSecondary},
  selectedLabel: {color: '#FFFFFF'},
});
