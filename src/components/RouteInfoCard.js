import React from 'react';
import PropTypes from 'prop-types';
import { View, Text, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as Animatable from 'react-native-animatable';
import { colors } from '../theme';
import { premiumSpacing, premiumBorderRadius, premiumShadows, premiumTypography } from '../theme/premium';

/**
 * Premium route information card with distance, duration, and fare
 */
const RouteInfoCard = ({ distance, duration, estimatedFare, loading }) => {
  if (loading) {
    return (
      <Animatable.View animation="pulse" iterationCount="infinite" style={styles.container}>
        <View style={styles.loadingContent}>
          <Icon name="route" size={24} color={colors.textLight} />
          <Text style={styles.loadingText}>Calculating route...</Text>
        </View>
      </Animatable.View>
    );
  }

  if (!distance || !duration) {
    return null;
  }

  return (
    <Animatable.View animation="fadeIn" duration={400} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.iconBadge}>
          <Icon name="route" size={20} color={colors.primary} />
        </View>
        <Text style={styles.headerTitle}>Route Details</Text>
      </View>
      
      <View style={styles.content}>
        <View style={styles.infoRow}>
          <View style={styles.infoItem}>
            <Icon name="straighten" size={18} color={colors.textSecondary} />
            <Text style={styles.infoLabel}>Distance</Text>
            <Text style={styles.infoValue}>{distance}</Text>
          </View>
          
          <View style={styles.divider} />
          
          <View style={styles.infoItem}>
            <Icon name="access-time" size={18} color={colors.textSecondary} />
            <Text style={styles.infoLabel}>Duration</Text>
            <Text style={styles.infoValue}>{duration}</Text>
          </View>
        </View>
        
        {estimatedFare && (
          <>
            <View style={styles.horizontalDivider} />
            <View style={styles.fareSection}>
              <View style={styles.fareRow}>
                <Text style={styles.fareLabel}>Estimated Fare</Text>
                <Text style={styles.fareValue}>${estimatedFare.toFixed(2)}</Text>
              </View>
              <Text style={styles.fareNote}>
                *Final fare may vary based on traffic and route
              </Text>
            </View>
          </>
        )}
      </View>
    </Animatable.View>
  );
};

RouteInfoCard.propTypes = {
  distance: PropTypes.string,
  duration: PropTypes.string,
  estimatedFare: PropTypes.number,
  loading: PropTypes.bool,
};

RouteInfoCard.defaultProps = {
  distance: null,
  duration: null,
  estimatedFare: null,
  loading: false,
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: premiumBorderRadius.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginVertical: premiumSpacing.md,
    overflow: 'hidden',
    ...premiumShadows.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: premiumSpacing.base,
    backgroundColor: colors.backgroundGray,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: premiumBorderRadius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: premiumSpacing.sm,
    ...premiumShadows.xs,
  },
  headerTitle: {
    fontSize: premiumTypography.scale.md,
    fontWeight: premiumTypography.weight.semiBold,
    color: colors.text,
  },
  content: {
    padding: premiumSpacing.base,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  infoItem: {
    flex: 1,
    alignItems: 'center',
    gap: premiumSpacing.xs,
  },
  infoLabel: {
    fontSize: premiumTypography.scale.xs,
    fontWeight: premiumTypography.weight.medium,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoValue: {
    fontSize: premiumTypography.scale.lg,
    fontWeight: premiumTypography.weight.bold,
    color: colors.text,
  },
  divider: {
    width: 1,
    backgroundColor: colors.borderLight,
    marginHorizontal: premiumSpacing.md,
  },
  horizontalDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: premiumSpacing.md,
  },
  fareSection: {
    gap: premiumSpacing.sm,
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fareLabel: {
    fontSize: premiumTypography.scale.md,
    fontWeight: premiumTypography.weight.medium,
    color: colors.text,
  },
  fareValue: {
    fontSize: premiumTypography.scale.xxl,
    fontWeight: premiumTypography.weight.bold,
    color: colors.primary,
  },
  fareNote: {
    fontSize: premiumTypography.scale.xs,
    fontWeight: premiumTypography.weight.normal,
    color: colors.textLight,
    fontStyle: 'italic',
  },
  loadingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: premiumSpacing.xl,
    gap: premiumSpacing.md,
  },
  loadingText: {
    fontSize: premiumTypography.scale.base,
    fontWeight: premiumTypography.weight.medium,
    color: colors.textLight,
  },
});

export default RouteInfoCard;
