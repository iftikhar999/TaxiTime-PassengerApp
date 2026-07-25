import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Avatar} from '../../components/ui/Avatar';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';

const POSITIVE_TAGS = [
  'Great conversation',
  'Clean car',
  'Smooth driving',
  'Professional',
  'Perfect route',
];

const NEGATIVE_TAGS = [
  'Late arrival',
  'Unsafe driving',
  'Wrong route',
];

export const RateDriverScreen = ({navigation, route}: any) => {
  const {job, driver} = route.params || {};

  const [rating, setRating] = useState(0);
  const [selectedPositive, setSelectedPositive] = useState<string[]>([]);
  const [selectedNegative, setSelectedNegative] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Extract driver info
  const driverFirstName = driver?.firstName || driver?.name?.split(' ')[0] || 'Driver';
  const driverLastName = driver?.lastName || driver?.name?.split(' ').slice(1).join(' ') || '';
  const driverName = driver?.name || `${driverFirstName} ${driverLastName}`.trim();
  const driverRating = driver?.rating?.average || driver?.rating || 0;

  const toggleTag = (tag: string, list: string[], setter: (v: string[]) => void) => {
    if (list.includes(tag)) {
      setter(list.filter(t => t !== tag));
    } else {
      setter([...list, tag]);
    }
  };

  const handleSubmit = async () => {
    if (rating === 0) return;

    const selectedTags = [...selectedPositive, ...selectedNegative];
    const jobId = job?.id || job?.jobId;
    const driverId = driver?.id;

    if (!jobId || !driverId) {
      // Fallback: navigate even without API call
      navigation.navigate('TipDriver', {job, driver, rating});
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post('/api/ratings', {
        tripId: jobId,
        rateeId: driverId,
        rating,
        comment: comment || undefined,
        tags: selectedTags.length > 0 ? selectedTags : undefined,
      });

      navigation.navigate('TipDriver', {job, driver, rating});
    } catch (error: any) {
      console.error('Rating submit error:', error);
      // If duplicate rating (409), still proceed
      if (error?.status === 409 || error?.response?.status === 409) {
        navigation.navigate('TipDriver', {job, driver, rating});
      } else {
        const message =
          error?.response?.data?.message ||
          error?.message ||
          'Failed to submit rating';
        Alert.alert('Error', message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = () => {
    navigation.reset({index: 0, routes: [{name: 'MainTabs'}]});
  };

  return (
    <Screen>
      <Header
        title="Rate Your Ride"
        onBack={() => navigation.goBack()}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Subtitle */}
        <Text style={styles.subtitle}>
          Your feedback helps us maintain high-end standards for every ride.
        </Text>

        {/* Driver card */}
        <View style={styles.driverSection}>
          <Avatar name={driverName} size={72} />
          <Text style={styles.driverName}>{driverName}</Text>
          <View style={styles.driverRatingRow}>
            <Icon name="star" size={16} color={Colors.dark.warning} />
            <Text style={styles.driverRatingText}>
              {driverRating > 0 ? Number(driverRating).toFixed(1) : 'New'}
            </Text>
          </View>
        </View>

        {/* Star rating */}
        <View style={styles.starRow}>
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity
              key={star}
              onPress={() => setRating(star)}
              activeOpacity={0.7}
              style={styles.starBtn}>
              <Icon
                name={star <= rating ? 'star' : 'star-border'}
                size={44}
                color={star <= rating ? Colors.dark.warning : Colors.dark.textMuted}
              />
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.ratingHint}>
          {rating === 0
            ? 'Tap to rate'
            : rating <= 2
            ? 'We can do better'
            : rating <= 4
            ? 'Good experience'
            : 'Excellent!'}
        </Text>

        <Divider spacing={Spacing.xl} />

        {/* What was great */}
        <Text style={styles.sectionTitle}>What was great?</Text>
        <View style={styles.tagContainer}>
          {POSITIVE_TAGS.map((tag) => (
            <TouchableOpacity
              key={tag}
              style={[
                styles.tag,
                selectedPositive.includes(tag) && styles.tagSelected,
              ]}
              onPress={() => toggleTag(tag, selectedPositive, setSelectedPositive)}
              activeOpacity={0.7}>
              <Text
                style={[
                  styles.tagText,
                  selectedPositive.includes(tag) && styles.tagTextSelected,
                ]}>
                {tag}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* What could be better */}
        <Text style={[styles.sectionTitle, {marginTop: Spacing.xl}]}>
          What could be better?
        </Text>
        <View style={styles.tagContainer}>
          {NEGATIVE_TAGS.map((tag) => (
            <TouchableOpacity
              key={tag}
              style={[
                styles.tag,
                selectedNegative.includes(tag) && styles.tagNegativeSelected,
              ]}
              onPress={() => toggleTag(tag, selectedNegative, setSelectedNegative)}
              activeOpacity={0.7}>
              <Text
                style={[
                  styles.tagText,
                  selectedNegative.includes(tag) && styles.tagTextSelected,
                ]}>
                {tag}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Divider spacing={Spacing.xl} />

        {/* Comment input */}
        <Text style={styles.sectionTitle}>Additional comments (optional)</Text>
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.textInput}
            value={comment}
            onChangeText={setComment}
            placeholder="Tell us more about your experience..."
            placeholderTextColor={Colors.dark.textMuted}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        {/* Submit CTA */}
        <Button
          title={submitting ? 'Submitting...' : 'Submit'}
          onPress={handleSubmit}
          disabled={rating === 0 || submitting}
          style={styles.submitBtn}
        />

        {/* Skip link */}
        <TouchableOpacity
          style={styles.skipRow}
          onPress={handleSkip}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.lg, paddingBottom: Spacing.huge},
  subtitle: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xxl,
    lineHeight: 22,
  },
  driverSection: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  driverName: {
    ...Typography.titleLarge,
    color: Colors.dark.text,
    marginTop: Spacing.md,
  },
  driverRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  driverRatingText: {
    ...Typography.labelMedium,
    color: Colors.dark.warning,
    marginLeft: 4,
  },
  starRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  starBtn: {
    paddingHorizontal: Spacing.sm,
  },
  ratingHint: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    textAlign: 'center',
  },
  sectionTitle: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    marginBottom: Spacing.md,
  },
  tagContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tag: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    marginRight: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  tagSelected: {
    backgroundColor: Colors.dark.primary,
    borderColor: Colors.dark.primary,
  },
  tagNegativeSelected: {
    backgroundColor: 'rgba(239,68,68,0.15)',
    borderColor: Colors.dark.error,
  },
  tagText: {
    ...Typography.labelMedium,
    color: Colors.dark.textSecondary,
  },
  tagTextSelected: {
    color: '#FFFFFF',
  },
  inputWrap: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    padding: Spacing.lg,
    marginBottom: Spacing.xxl,
  },
  textInput: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    minHeight: 80,
  },
  submitBtn: {
    marginBottom: Spacing.lg,
  },
  skipRow: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  skipText: {
    ...Typography.labelLarge,
    color: Colors.dark.textMuted,
  },
});
