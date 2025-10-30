import React, { useRef } from 'react';
import PropTypes from 'prop-types';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as Animatable from 'react-native-animatable';
import { colors } from '../theme';
import {
  premiumSpacing,
  premiumBorderRadius,
  premiumShadows,
  premiumTypography,
} from '../theme/premium';

const Stepper = ({ label, value, onIncrement, onDecrement, min, max, icon }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const animatePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleIncrement = () => {
    if (value < max) {
      animatePress();
      onIncrement();
    }
  };

  const handleDecrement = () => {
    if (value > min) {
      animatePress();
      onDecrement();
    }
  };

  return (
    <Animatable.View animation="fadeInUp" duration={400} style={styles.optionCard}>
      <View style={styles.optionHeader}>
        <View style={styles.iconBadge}>
          {icon && <Icon name={icon} size={18} color={colors.primary} />}
        </View>
        <Text style={styles.optionLabel}>{label}</Text>
      </View>
      <Animated.View style={[styles.stepperContainer, { transform: [{ scale: scaleAnim }] }]}>
        <TouchableOpacity
          style={[
            styles.stepperButton,
            value <= min && styles.stepperButtonDisabled,
          ]}
          onPress={handleDecrement}
          disabled={value <= min}
          activeOpacity={0.7}
        >
          <Icon
            name="remove"
            size={18}
            color={value <= min ? colors.textLight : colors.textInverse}
          />
        </TouchableOpacity>
        <View style={styles.valueContainer}>
          <Text style={styles.stepperValue}>{value}</Text>
        </View>
        <TouchableOpacity
          style={[
            styles.stepperButton,
            value >= max && styles.stepperButtonDisabled,
          ]}
          onPress={handleIncrement}
          disabled={value >= max}
          activeOpacity={0.7}
        >
          <Icon
            name="add"
            size={18}
            color={value >= max ? colors.textLight : colors.textInverse}
          />
        </TouchableOpacity>
      </Animated.View>
    </Animatable.View>
  );
};

const Toggle = ({ label, value, onToggle, icon, delay }) => {
  const slideAnim = useRef(new Animated.Value(value ? 1 : 0)).current;

  React.useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: value ? 1 : 0,
      friction: 6,
      tension: 40,
      useNativeDriver: false,
    }).start();
  }, [value, slideAnim]);

  return (
    <Animatable.View
      animation="fadeInUp"
      duration={400}
      delay={delay}
      style={styles.optionCard}
    >
      <View style={styles.optionHeader}>
        <View style={styles.iconBadge}>
          {icon && <Icon name={icon} size={18} color={colors.primary} />}
        </View>
        <Text style={styles.optionLabel}>{label}</Text>
      </View>
      <TouchableOpacity
        style={[styles.toggleContainer, value && styles.toggleActive]}
        onPress={onToggle}
        activeOpacity={0.8}
      >
        <Animated.View
          style={[
            styles.toggleThumb,
            value && styles.toggleThumbActive,
            {
              transform: [
                {
                  translateX: slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 32],
                  }),
                },
              ],
            },
          ]}
        >
          <Icon
            name={value ? 'check' : 'close'}
            size={14}
            color={value ? colors.textInverse : colors.textLight}
          />
        </Animated.View>
        <Text style={[styles.toggleText, value && styles.toggleTextActive]}>
          {value ? 'Yes' : 'No'}
        </Text>
      </TouchableOpacity>
    </Animatable.View>
  );
};

const RideOptionsSelector = ({
  passengers,
  bags,
  wheelchair,
  towService,
  onPassengersChange,
  onBagsChange,
  onWheelchairChange,
  onTowServiceChange,
}) => {
  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        decelerationRate="fast"
        snapToInterval={156}
        snapToAlignment="start"
      >
        <Stepper
          label="Passengers"
          value={passengers}
          min={1}
          max={6}
          icon="person"
          onIncrement={() => onPassengersChange(Math.min(passengers + 1, 6))}
          onDecrement={() => onPassengersChange(Math.max(passengers - 1, 1))}
        />
        <Stepper
          label="Bags"
          value={bags}
          min={0}
          max={6}
          icon="luggage"
          onIncrement={() => onBagsChange(Math.min(bags + 1, 6))}
          onDecrement={() => onBagsChange(Math.max(bags - 1, 0))}
        />
        <Toggle
          label="Wheelchair"
          value={wheelchair}
          icon="accessible"
          delay={100}
          onToggle={() => onWheelchairChange(!wheelchair)}
        />
        <Toggle
          label="Tow Service"
          value={towService}
          icon="local-shipping"
          delay={200}
          onToggle={() => onTowServiceChange(!towService)}
        />
      </ScrollView>
    </View>
  );
};

Stepper.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.number.isRequired,
  onIncrement: PropTypes.func.isRequired,
  onDecrement: PropTypes.func.isRequired,
  min: PropTypes.number,
  max: PropTypes.number,
  icon: PropTypes.string,
};

Stepper.defaultProps = {
  min: 0,
  max: 6,
  icon: undefined,
};

Toggle.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
  icon: PropTypes.string,
  delay: PropTypes.number,
};

Toggle.defaultProps = {
  icon: undefined,
  delay: 0,
};

RideOptionsSelector.propTypes = {
  passengers: PropTypes.number,
  bags: PropTypes.number,
  wheelchair: PropTypes.bool,
  towService: PropTypes.bool,
  onPassengersChange: PropTypes.func.isRequired,
  onBagsChange: PropTypes.func.isRequired,
  onWheelchairChange: PropTypes.func.isRequired,
  onTowServiceChange: PropTypes.func.isRequired,
};

RideOptionsSelector.defaultProps = {
  passengers: 1,
  bags: 0,
  wheelchair: false,
  towService: false,
};

const styles = StyleSheet.create({
  container: {
    marginVertical: premiumSpacing.base,
  },
  scrollContent: {
    paddingHorizontal: premiumSpacing.base,
    gap: premiumSpacing.md,
  },
  optionCard: {
    backgroundColor: colors.surface,
    borderRadius: premiumBorderRadius.xl,
    padding: premiumSpacing.base,
    minWidth: 140,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...premiumShadows.sm,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: premiumSpacing.md,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: premiumBorderRadius.full,
    backgroundColor: colors.backgroundGray,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: premiumSpacing.sm,
  },
  optionLabel: {
    fontSize: premiumTypography.scale.sm,
    fontWeight: premiumTypography.weight.medium,
    color: colors.textSecondary,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: premiumSpacing.sm,
  },
  stepperButton: {
    width: 36,
    height: 36,
    borderRadius: premiumBorderRadius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...premiumShadows.sm,
  },
  stepperButtonDisabled: {
    backgroundColor: colors.backgroundGray,
    opacity: 0.4,
  },
  valueContainer: {
    flex: 1,
    alignItems: 'center',
  },
  stepperValue: {
    fontSize: premiumTypography.scale.xxl,
    fontWeight: premiumTypography.weight.bold,
    color: colors.text,
  },
  toggleContainer: {
    position: 'relative',
    height: 40,
    backgroundColor: colors.backgroundGray,
    borderRadius: premiumBorderRadius.full,
    justifyContent: 'center',
    paddingHorizontal: premiumSpacing.xs,
  },
  toggleActive: {
    backgroundColor: colors.successLight,
  },
  toggleThumb: {
    position: 'absolute',
    left: 4,
    width: 32,
    height: 32,
    borderRadius: premiumBorderRadius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...premiumShadows.md,
  },
  toggleThumbActive: {
    backgroundColor: colors.success,
  },
  toggleText: {
    fontSize: premiumTypography.scale.sm,
    fontWeight: premiumTypography.weight.medium,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  toggleTextActive: {
    color: colors.success,
    fontWeight: premiumTypography.weight.semiBold,
  },
});

export default RideOptionsSelector;
