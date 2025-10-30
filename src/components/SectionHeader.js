import React from 'react';
import PropTypes from 'prop-types';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { colors } from '../theme';
import { premiumSpacing, premiumTypography } from '../theme/premium';

/**
 * Professional section header with optional action button
 */
const SectionHeader = ({
  title,
  subtitle,
  icon,
  iconColor = colors.primary,
  action,
  actionIcon,
  onActionPress,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.content}>
        {icon && (
          <View style={styles.iconContainer}>
            <Icon name={icon} size={24} color={iconColor} />
          </View>
        )}
        <View style={styles.textContainer}>
          <Text style={styles.title}>{title}</Text>
          {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
      </View>
      {(action || actionIcon) && (
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={onActionPress}
          activeOpacity={0.7}
        >
          {actionIcon && <Icon name={actionIcon} size={20} color={colors.primary} />}
          {action && <Text style={styles.actionText}>{action}</Text>}
        </TouchableOpacity>
      )}
    </View>
  );
};

SectionHeader.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  icon: PropTypes.string,
  iconColor: PropTypes.string,
  action: PropTypes.string,
  actionIcon: PropTypes.string,
  onActionPress: PropTypes.func,
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: premiumSpacing.md,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    marginRight: premiumSpacing.sm,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: premiumTypography.scale.lg,
    fontWeight: premiumTypography.weight.semiBold,
    color: colors.text,
    lineHeight: premiumTypography.scale.lg * premiumTypography.lineHeight.snug,
  },
  subtitle: {
    fontSize: premiumTypography.scale.sm,
    fontWeight: premiumTypography.weight.normal,
    color: colors.textSecondary,
    marginTop: premiumSpacing.xxs,
    lineHeight: premiumTypography.scale.sm * premiumTypography.lineHeight.normal,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: premiumSpacing.sm,
    paddingVertical: premiumSpacing.xs,
  },
  actionText: {
    fontSize: premiumTypography.scale.base,
    fontWeight: premiumTypography.weight.medium,
    color: colors.primary,
    marginLeft: premiumSpacing.xxs,
  },
});

export default SectionHeader;
