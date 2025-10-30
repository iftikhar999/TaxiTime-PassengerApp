import React from 'react';
import PropTypes from 'prop-types';
import { View, StyleSheet } from 'react-native';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { colors } from '../theme';
import { premiumSpacing, premiumBorderRadius, premiumShadows, premiumTypography } from '../theme/premium';

const GOOGLE_MAPS_API_KEY = 'AIzaSyBhcA7J8ZefAwlzhuYUNDIf_W3Yzy_16gA';

/**
 * Premium location input with Google Places autocomplete
 */
const LocationInput = React.forwardRef(({
  placeholder,
  icon = 'location-on',
  iconColor = colors.primary,
  onLocationSelect,
  initialValue,
}, ref) => {
  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Icon name={icon} size={22} color={iconColor} />
      </View>
      <GooglePlacesAutocomplete
        ref={ref}
        placeholder={placeholder}
        fetchDetails
        onPress={(data, details = null) => {
          if (details && onLocationSelect) {
            onLocationSelect({
              latitude: details.geometry.location.lat,
              longitude: details.geometry.location.lng,
              address: data.description,
            });
          }
        }}
        query={{
          key: GOOGLE_MAPS_API_KEY,
          language: 'en',
        }}
        textInputProps={{
          placeholderTextColor: colors.textLight,
          autoCapitalize: 'none',
          autoCorrect: false,
          style: styles.input,
        }}
        styles={{
          container: styles.autocompleteContainer,
          textInput: styles.textInput,
          listView: styles.listView,
          row: styles.row,
          description: styles.description,
          predefinedPlacesDescription: styles.predefinedPlacesDescription,
        }}
        enablePoweredByContainer={false}
        debounce={300}
      />
    </View>
  );
});

LocationInput.propTypes = {
  placeholder: PropTypes.string.isRequired,
  icon: PropTypes.string,
  iconColor: PropTypes.string,
  onLocationSelect: PropTypes.func,
  initialValue: PropTypes.string,
};

LocationInput.displayName = 'LocationInput';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: premiumBorderRadius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: premiumSpacing.md,
    ...premiumShadows.xs,
  },
  iconContainer: {
    paddingLeft: premiumSpacing.base,
    paddingRight: premiumSpacing.sm,
  },
  autocompleteContainer: {
    flex: 1,
  },
  textInput: {
    height: 56,
    fontSize: premiumTypography.scale.base,
    fontWeight: premiumTypography.weight.medium,
    color: colors.text,
    backgroundColor: 'transparent',
    paddingRight: premiumSpacing.base,
  },
  input: {
    fontSize: premiumTypography.scale.base,
    fontWeight: premiumTypography.weight.medium,
    color: colors.text,
  },
  listView: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderRadius: premiumBorderRadius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...premiumShadows.lg,
    maxHeight: 300,
  },
  row: {
    padding: premiumSpacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  description: {
    fontSize: premiumTypography.scale.base,
    color: colors.text,
    fontWeight: premiumTypography.weight.normal,
  },
  predefinedPlacesDescription: {
    fontSize: premiumTypography.scale.base,
    color: colors.primary,
    fontWeight: premiumTypography.weight.medium,
  },
});

export default LocationInput;
