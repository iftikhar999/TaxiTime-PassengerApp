import React from 'react';
import PropTypes from 'prop-types';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as Animatable from 'react-native-animatable';
import { colors } from '../theme';
import { premiumSpacing, premiumBorderRadius, premiumShadows, premiumTypography } from '../theme/premium';

/**
 * Premium vehicle selection card with auto-selected badge
 */
const VehicleCard = ({
  title,
  description,
  icon,
  price,
  eta,
  isSelected,
  isAutoSelected,
  onPress,
  disabled,
}) => {
  return (
    <Animatable.View animation="fadeIn" duration={300}>
      <TouchableOpacity
        style={[
          styles.container,
          isSelected && styles.containerSelected,
          disabled && styles.containerDisabled,
        ]}
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.7}
      >
        <View style={styles.content}>
          <View style={styles.leftSection}>
            <View style={[styles.iconContainer, isSelected && styles.iconContainerSelected]}>
              <Icon 
                name={icon} 
                size={28} 
                color={isSelected ? colors.textInverse : colors.primary} 
              />
            </View>
            <View style={styles.infoContainer}>
              <View style={styles.titleRow}>
                <Text style={[styles.title, isSelected && styles.titleSelected]}>
                  {title}
                </Text>
                {isAutoSelected && (
                  <View style={styles.autoBadge}>
                    <Text style={styles.autoText}>Auto</Text>
                  </View>
                )}
              </View>
              <Text style={styles.description}>{description}</Text>
              {eta && <Text style={styles.eta}>{eta}</Text>}
            </View>
          </View>
          
          {price && (
            <View style={styles.priceContainer}>
              <Text style={[styles.price, isSelected && styles.priceSelected]}>
                ${price}
              </Text>
            </View>
          )}
        </View>
        
        {isSelected && (
          <View style={styles.checkmark}>
            <Icon name="check-circle" size={24} color={colors.success} />
          </View>
        )}
      </TouchableOpacity>
    </Animatable.View>
  );
};

VehicleCard.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  icon: PropTypes.string.isRequired,
  price: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  eta: PropTypes.string,
  isSelected: PropTypes.bool,
  isAutoSelected: PropTypes.bool,
  onPress: PropTypes.func,
  disabled: PropTypes.bool,
};

VehicleCard.defaultProps = {
  price: null,
  eta: null,
  isSelected: false,
  isAutoSelected: false,
  onPress: () => {},
  disabled: false,
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: premiumBorderRadius.xl,
    borderWidth: 2,
    borderColor: colors.borderLight,
    padding: premiumSpacing.base,
    marginBottom: premiumSpacing.md,
    ...premiumShadows.sm,
  },
  containerSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.backgroundGray,
    ...premiumShadows.md,
  },
  containerDisabled: {
    opacity: 0.5,
  },
  content: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: premiumBorderRadius.lg,
    backgroundColor: colors.backgroundGray,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: premiumSpacing.md,
  },
  iconContainerSelected: {
    backgroundColor: colors.primary,
  },
  infoContainer: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: premiumSpacing.xxs,
  },
  title: {
    fontSize: premiumTypography.scale.lg,
    fontWeight: premiumTypography.weight.semiBold,
    color: colors.text,
    marginRight: premiumSpacing.sm,
  },
  titleSelected: {
    color: colors.primary,
  },
  autoBadge: {
    backgroundColor: colors.accent,
    paddingHorizontal: premiumSpacing.sm,
    paddingVertical: premiumSpacing.xxs,
    borderRadius: premiumBorderRadius.sm,
  },
  autoText: {
    fontSize: premiumTypography.scale.xs,
    fontWeight: premiumTypography.weight.bold,
    color: colors.textInverse,
    textTransform: 'uppercase',
  },
  description: {
    fontSize: premiumTypography.scale.sm,
    fontWeight: premiumTypography.weight.normal,
    color: colors.textSecondary,
    marginBottom: premiumSpacing.xxs,
  },
  eta: {
    fontSize: premiumTypography.scale.xs,
    fontWeight: premiumTypography.weight.medium,
    color: colors.textLight,
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  price: {
    fontSize: premiumTypography.scale.xl,
    fontWeight: premiumTypography.weight.bold,
    color: colors.text,
  },
  priceSelected: {
    color: colors.primary,
  },
  checkmark: {
    position: 'absolute',
    top: premiumSpacing.sm,
    right: premiumSpacing.sm,
  },
});

export default VehicleCard;
