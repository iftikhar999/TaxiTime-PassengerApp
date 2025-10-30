import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { colors } from '../theme';
import { premiumColors, premiumShadows, premiumBorderRadius, premiumSpacing } from '../theme/premium';

/**
 * CompanyPricingCard - Display pricing option from a specific company
 * Shows company details, fare, ETA, and features
 */
const CompanyPricingCard = ({
  company,
  isSelected = false,
  isBestValue = false,
  isFastest = false,
  onPress,
  disabled = false,
}) => {
  return (
    <TouchableOpacity
      style={[
        styles.card,
        isSelected && styles.cardSelected,
        disabled && styles.cardDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}>
      
      {/* Badge row */}
      <View style={styles.badgeRow}>
        {isBestValue && (
          <View style={[styles.badge, styles.badgeBestValue]}>
            <Icon name="star" size={12} color="#FFD700" />
            <Text style={styles.badgeText}>Best Value</Text>
          </View>
        )}
        {isFastest && (
          <View style={[styles.badge, styles.badgeFastest]}>
            <Icon name="flash-on" size={12} color="#00D4AA" />
            <Text style={styles.badgeText}>Fastest</Text>
          </View>
        )}
      </View>
      
      {/* Header with company info */}
      <View style={styles.header}>
        <View style={styles.companyInfo}>
          {company.companyLogo ? (
            <Image
              source={{ uri: company.companyLogo }}
              style={styles.companyLogo}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.companyLogoPlaceholder}>
              <Icon name="business" size={24} color={colors.primary} />
            </View>
          )}
          
          <View style={styles.companyDetails}>
            <Text style={styles.companyName}>{company.companyName}</Text>
            <View style={styles.ratingRow}>
              <Icon name="star" size={14} color="#FFD700" />
              <Text style={styles.rating}>{company.rating}</Text>
              <Text style={styles.drivers}>• {company.availableDrivers} drivers</Text>
            </View>
          </View>
        </View>
        
        {/* Checkmark for selected */}
        {isSelected && (
          <View style={styles.checkmark}>
            <Icon name="check-circle" size={24} color={colors.secondary} />
          </View>
        )}
      </View>
      
      {/* Pricing and ETA */}
      <View style={styles.pricingRow}>
        <View style={styles.priceContainer}>
          <Text style={styles.currency}>$</Text>
          <Text style={styles.price}>{company.estimatedFare}</Text>
        </View>
        
        <View style={styles.etaContainer}>
          <Icon name="schedule" size={16} color={colors.text.secondary} />
          <Text style={styles.eta}>{company.eta}</Text>
        </View>
      </View>
      
      {/* Features */}
      {company.features && company.features.length > 0 && (
        <View style={styles.featuresContainer}>
          {company.features.slice(0, 3).map((feature, index) => (
            <View key={index} style={styles.featureChip}>
              <Icon name="check" size={12} color={colors.secondary} />
              <Text style={styles.featureText}>{feature}</Text>
            </View>
          ))}
        </View>
      )}
      
      {/* Vehicle type info */}
      <View style={styles.footer}>
        <Icon name="directions-car" size={14} color={colors.text.secondary} />
        <Text style={styles.vehicleType}>{company.vehicleType}</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: premiumBorderRadius.lg,
    padding: premiumSpacing.md,
    marginBottom: premiumSpacing.sm,
    borderWidth: 2,
    borderColor: 'transparent',
    ...premiumShadows.md,
  },
  cardSelected: {
    borderColor: colors.secondary,
    backgroundColor: premiumColors.glassDark.background,
  },
  cardDisabled: {
    opacity: 0.5,
  },
  badgeRow: {
    flexDirection: 'row',
    marginBottom: premiumSpacing.xs,
    minHeight: 20,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: premiumSpacing.xs,
    paddingVertical: 2,
    borderRadius: premiumBorderRadius.full,
    marginRight: premiumSpacing.xs,
  },
  badgeBestValue: {
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
  },
  badgeFastest: {
    backgroundColor: 'rgba(0, 212, 170, 0.15)',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.text.primary,
    marginLeft: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: premiumSpacing.sm,
  },
  companyInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  companyLogo: {
    width: 48,
    height: 48,
    borderRadius: premiumBorderRadius.md,
  },
  companyLogoPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: premiumBorderRadius.md,
    backgroundColor: premiumColors.glassDark.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  companyDetails: {
    marginLeft: premiumSpacing.sm,
    flex: 1,
  },
  companyName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rating: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
    marginLeft: 4,
  },
  drivers: {
    fontSize: 12,
    color: colors.text.secondary,
    marginLeft: 4,
  },
  checkmark: {
    marginLeft: premiumSpacing.sm,
  },
  pricingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: premiumSpacing.sm,
    paddingTop: premiumSpacing.sm,
    borderTopWidth: 1,
    borderTopColor: premiumColors.glassDark.border,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  currency: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text.primary,
  },
  price: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text.primary,
  },
  etaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: premiumColors.glassDark.background,
    paddingHorizontal: premiumSpacing.sm,
    paddingVertical: premiumSpacing.xs,
    borderRadius: premiumBorderRadius.full,
  },
  eta: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
    marginLeft: 4,
  },
  featuresContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: premiumSpacing.xs,
  },
  featureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: premiumColors.glassDark.background,
    paddingHorizontal: premiumSpacing.xs,
    paddingVertical: 4,
    borderRadius: premiumBorderRadius.full,
    marginRight: premiumSpacing.xs,
    marginBottom: premiumSpacing.xs,
  },
  featureText: {
    fontSize: 11,
    color: colors.text.secondary,
    marginLeft: 4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: premiumSpacing.xs,
    borderTopWidth: 1,
    borderTopColor: premiumColors.glassDark.border,
  },
  vehicleType: {
    fontSize: 12,
    color: colors.text.secondary,
    marginLeft: 4,
    textTransform: 'capitalize',
  },
});

export default CompanyPricingCard;
