import React, {useState} from 'react';
import {View, TextInput, Text, StyleSheet, TouchableOpacity, TextInputProps} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  leftIcon?: string;
  rightIcon?: string;
  onRightIconPress?: () => void;
  isPassword?: boolean;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  leftIcon,
  rightIcon,
  onRightIconPress,
  isPassword = false,
  style,
  ...rest
}) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <View style={styles.wrapper}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[styles.container, error && styles.errorBorder]}>
        {leftIcon && (
          <Icon name={leftIcon} size={20} color={Colors.dark.textMuted} style={styles.leftIcon} />
        )}
        <TextInput
          style={[styles.input, style]}
          placeholderTextColor={Colors.dark.textMuted}
          secureTextEntry={isPassword && !showPassword}
          {...rest}
        />
        {isPassword && (
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.rightIcon}>
            <Icon
              name={showPassword ? 'visibility' : 'visibility-off'}
              size={20}
              color={Colors.dark.textMuted}
            />
          </TouchableOpacity>
        )}
        {rightIcon && !isPassword && (
          <TouchableOpacity onPress={onRightIconPress} style={styles.rightIcon}>
            <Icon name={rightIcon} size={20} color={Colors.dark.textMuted} />
          </TouchableOpacity>
        )}
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {marginBottom: Spacing.lg},
  label: {...Typography.labelMedium, color: Colors.dark.textSecondary, marginBottom: Spacing.xs},
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.inputBg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    paddingHorizontal: Spacing.lg,
    minHeight: 52,
  },
  errorBorder: {borderColor: Colors.dark.error},
  input: {
    flex: 1,
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    paddingVertical: Spacing.md,
  },
  leftIcon: {marginRight: Spacing.sm},
  rightIcon: {marginLeft: Spacing.sm, padding: 4},
  error: {...Typography.bodySmall, color: Colors.dark.error, marginTop: Spacing.xs},
});
