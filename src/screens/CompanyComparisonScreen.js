import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as Animatable from 'react-native-animatable';
import PropTypes from 'prop-types';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import { premiumColors, premiumShadows, premiumBorderRadius, premiumSpacing } from '../theme/premium';
import CompanyPricingCard from '../components/CompanyPricingCard';
import GlassCard from '../components/GlassCard';
import AnimatedButton from '../components/AnimatedButton';
import SectionHeader from '../components/SectionHeader';
import { getMultiCompanyPricing } from '../services/companyService';

/**
 * CompanyComparisonScreen - Shows pricing from multiple companies
 * User can compare and select the best option
 */
const CompanyComparisonScreen = ({ route, navigation }) => {
  const { routeData } = route.params || {};
  
  const [pricingOptions, setPricingOptions] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchPricingOptions();
  }, []);

  const fetchPricingOptions = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const options = await getMultiCompanyPricing(routeData);
      
      // Sort by price (lowest first)
      const sorted = options.sort((a, b) => 
        parseFloat(a.estimatedFare) - parseFloat(b.estimatedFare)
      );
      
      setPricingOptions(sorted);
      
      // Auto-select best value (lowest price)
      if (sorted.length > 0) {
        setSelectedCompanyId(sorted[0].companyId);
      }
    } catch (err) {
      console.error('Error fetching pricing:', err);
      setError('Unable to fetch pricing. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    if (!selectedCompanyId) return;
    
    const selectedOption = pricingOptions.find(
      option => option.companyId === selectedCompanyId
    );
    
    navigation.navigate('ConfirmRide', {
      company: selectedOption,
      routeData,
    });
  };

  const getBestValue = () => {
    if (pricingOptions.length === 0) return null;
    return pricingOptions[0]; // Already sorted by price
  };

  const getFastest = () => {
    if (pricingOptions.length === 0) return null;
    
    const sorted = [...pricingOptions].sort((a, b) => {
      const etaA = parseInt(a.eta.split('-')[0]);
      const etaB = parseInt(b.eta.split('-')[0]);
      return etaA - etaB;
    });
    
    return sorted[0];
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.secondary} />
          <Text style={styles.loadingText}>Finding best prices...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={styles.errorContainer}>
          <Icon name="error-outline" size={64} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
          <AnimatedButton
            title="Try Again"
            onPress={fetchPricingOptions}
            variant="primary"
            icon="refresh"
          />
        </View>
      </SafeAreaView>
    );
  }

  const bestValue = getBestValue();
  const fastest = getFastest();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={24} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Compare Prices</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Route Info Card */}
      <Animatable.View animation="fadeInDown" duration={600} delay={100}>
        <GlassCard elevation="md" style={styles.routeInfoCard}>
          <View style={styles.routeRow}>
            <View style={styles.routePoint}>
              <View style={styles.pickupDot} />
              <Text style={styles.routeLabel} numberOfLines={1}>
                {routeData?.pickup?.address || 'Pickup Location'}
              </Text>
            </View>
            <Icon name="arrow-forward" size={20} color={colors.text.secondary} />
            <View style={styles.routePoint}>
              <View style={styles.destinationDot} />
              <Text style={styles.routeLabel} numberOfLines={1}>
                {routeData?.destination?.address || 'Destination'}
              </Text>
            </View>
          </View>
          
          <View style={styles.routeDetails}>
            <View style={styles.routeDetail}>
              <Icon name="straighten" size={16} color={colors.text.secondary} />
              <Text style={styles.routeDetailText}>
                {routeData?.distance?.toFixed(1) || '0'} km
              </Text>
            </View>
            <View style={styles.routeDetail}>
              <Icon name="schedule" size={16} color={colors.text.secondary} />
              <Text style={styles.routeDetailText}>
                {routeData?.duration || '0'} min
              </Text>
            </View>
          </View>
        </GlassCard>
      </Animatable.View>

      {/* Companies List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        
        <Animatable.View animation="fadeIn" duration={600} delay={200}>
          <SectionHeader
            title="Available Companies"
            subtitle={`${pricingOptions.length} options in your area`}
            icon="store"
          />
        </Animatable.View>

        {pricingOptions.map((company, index) => (
          <Animatable.View
            key={company.companyId}
            animation="fadeInUp"
            duration={600}
            delay={300 + index * 100}>
            <CompanyPricingCard
              company={company}
              isSelected={selectedCompanyId === company.companyId}
              isBestValue={bestValue?.companyId === company.companyId}
              isFastest={fastest?.companyId === company.companyId}
              onPress={() => setSelectedCompanyId(company.companyId)}
            />
          </Animatable.View>
        ))}
      </ScrollView>

      {/* Footer with Confirm Button */}
      <Animatable.View
        animation="fadeInUp"
        duration={600}
        delay={400}
        style={styles.footer}>
        <GlassCard elevation="lg" style={styles.footerCard}>
          {selectedCompanyId && (
            <View style={styles.selectedInfo}>
              <Text style={styles.selectedLabel}>Selected Company</Text>
              <Text style={styles.selectedCompany}>
                {pricingOptions.find(c => c.companyId === selectedCompanyId)?.companyName}
              </Text>
            </View>
          )}
          
          <AnimatedButton
            title="Confirm & Book"
            onPress={handleConfirm}
            variant="primary"
            size="large"
            icon="check-circle"
            disabled={!selectedCompanyId}
          />
        </GlassCard>
      </Animatable.View>
    </SafeAreaView>
  );
};

CompanyComparisonScreen.propTypes = {
  route: PropTypes.shape({
    params: PropTypes.shape({
      routeData: PropTypes.shape({
        pickup: PropTypes.object,
        destination: PropTypes.object,
        distance: PropTypes.number,
        duration: PropTypes.number,
        requirements: PropTypes.object,
      }),
    }),
  }).isRequired,
  navigation: PropTypes.shape({
    navigate: PropTypes.func.isRequired,
    goBack: PropTypes.func.isRequired,
  }).isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...typography.body,
    color: colors.text.secondary,
    marginTop: premiumSpacing.md,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: premiumSpacing.lg,
  },
  errorText: {
    ...typography.h3,
    color: colors.text.primary,
    textAlign: 'center',
    marginVertical: premiumSpacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: premiumSpacing.md,
    paddingVertical: premiumSpacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: premiumColors.glassDark.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: premiumBorderRadius.full,
    backgroundColor: premiumColors.glassDark.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.h2,
    color: colors.text.primary,
  },
  headerSpacer: {
    width: 40,
  },
  routeInfoCard: {
    margin: premiumSpacing.md,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: premiumSpacing.sm,
  },
  routePoint: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pickupDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.secondary,
    marginRight: premiumSpacing.xs,
  },
  destinationDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.error,
    marginRight: premiumSpacing.xs,
  },
  routeLabel: {
    ...typography.caption,
    color: colors.text.secondary,
    flex: 1,
  },
  routeDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: premiumSpacing.sm,
    borderTopWidth: 1,
    borderTopColor: premiumColors.glassDark.border,
  },
  routeDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: premiumSpacing.lg,
  },
  routeDetailText: {
    ...typography.caption,
    color: colors.text.secondary,
    marginLeft: premiumSpacing.xs,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: premiumSpacing.md,
    paddingTop: 0,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: premiumColors.glassDark.border,
  },
  footerCard: {
    margin: premiumSpacing.md,
    marginBottom: premiumSpacing.sm,
  },
  selectedInfo: {
    marginBottom: premiumSpacing.md,
  },
  selectedLabel: {
    ...typography.caption,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  selectedCompany: {
    ...typography.h3,
    color: colors.text.primary,
  },
});

export default CompanyComparisonScreen;
