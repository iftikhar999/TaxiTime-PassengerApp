import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  SectionList,
  TouchableOpacity,
  Image,
  TextInput,
  Platform,
  PermissionsAndroid,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Geolocation from '@react-native-community/geolocation';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import apiClient from '../../services/apiClient';
import {useFoodCartStore} from '../../store/foodCartStore';

type Merchant = {
  id: string;
  name: string;
  description?: string;
  logo?: string | null;
  businessType: string;
  cuisine?: string[];
  priceRange?: string | null;
  rating?: number | null;
  ratingCount?: number | null;
  isOpen: boolean;
  avgPrepTimeMinutes?: number | null;
  minOrderAmount?: number | null;
  distanceKm?: number | null;
};

const TYPE_FILTERS: {key: string | null; label: string}[] = [
  {key: null,        label: 'All'},
  {key: 'RESTAURANT', label: 'Restaurants'},
  {key: 'GROCERY',   label: 'Grocery'},
  {key: 'PHARMACY',  label: 'Pharmacy'},
];
const SECTION_LABELS: Record<string, string> = {
  RESTAURANT: 'Restaurants',
  GROCERY:    'Grocery',
  PHARMACY:   'Pharmacy',
  STORE:      'Stores',
  OTHER:      'Other',
};
const SECTION_EMOJI: Record<string, string> = {
  RESTAURANT: '🍽️',
  GROCERY:    '🛒',
  PHARMACY:   '💊',
  STORE:      '🏪',
  OTHER:      '🛍️',
};

export const FoodMerchantsScreen = ({navigation}: any) => {
  const cartLines = useFoodCartStore(s => s.lines);
  const cartMerchant = useFoodCartStore(s => s.merchant);

  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState(true);
  const [coords, setCoords] = useState<{lat: number; lng: number} | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Best-effort GPS fetch — no permission, no problem (we still
      // load merchants, just without distance sorting).
      try {
        if (Platform.OS === 'android') {
          await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
        }
        Geolocation.getCurrentPosition(
          pos => {
            if (cancelled) return;
            setCoords({lat: pos.coords.latitude, lng: pos.coords.longitude});
          },
          () => { /* deny / timeout — fall through with no coords */ },
          {enableHighAccuracy: true, timeout: 6000, maximumAge: 60000},
        );
      } catch { /* ignore */ }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const params: any = {};
        if (coords) { params.lat = coords.lat; params.lng = coords.lng; params.radiusKm = 30; }
        if (type) params.businessType = type;
        if (search.trim()) params.search = search.trim();
        const res = await apiClient.get('/api/public/merchants', {params});
        if (cancelled) return;
        setMerchants(res.data?.data || []);
      } catch {
        if (!cancelled) setMerchants([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [coords?.lat, coords?.lng, type, search]);

  const total = cartLines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const itemCount = cartLines.reduce((sum, l) => sum + l.qty, 0);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Icon name="arrow-back" size={22} color={Colors.dark.text} />
        </TouchableOpacity>
        <View style={{flex: 1}}>
          <Text style={styles.headerTitle}>Food & Groceries</Text>
          <Text style={styles.headerSubtitle}>
            {coords ? 'Showing nearby places' : 'Browse all places'}
          </Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <Icon name="search" size={20} color={Colors.dark.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search restaurants, dishes, cuisines"
          placeholderTextColor={Colors.dark.textMuted}
          style={styles.searchInput}
        />
      </View>

      {/* Type filter pills */}
      <View style={styles.filterRow}>
        <FlatList
          data={TYPE_FILTERS}
          keyExtractor={i => i.label}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{paddingHorizontal: Spacing.lg, gap: 8}}
          renderItem={({item}) => {
            const active = item.key === type;
            return (
              <TouchableOpacity
                onPress={() => setType(item.key)}
                style={[styles.filterPill, active && styles.filterPillActive]}>
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{item.label}</Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={Colors.dark.primary} />
          <Text style={styles.loadingText}>Loading places…</Text>
        </View>
      ) : merchants.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Icon name="restaurant" size={48} color={Colors.dark.textMuted} />
          <Text style={styles.emptyTitle}>No places found</Text>
          <Text style={styles.emptyText}>Try a different search or filter.</Text>
        </View>
      ) : type ? (
        // A specific type was picked — show a single flat list (no
        // section headers, since they'd all be the same type).
        <FlatList
          data={merchants}
          keyExtractor={m => m.id}
          contentContainerStyle={{padding: Spacing.lg, paddingBottom: cartLines.length > 0 ? 110 : Spacing.lg, gap: 12}}
          renderItem={({item}) => (
            <MerchantCard
              merchant={item}
              onPress={() =>
                navigation.navigate('RestaurantDetail', {merchantId: item.id, merchant: item})
              }
            />
          )}
        />
      ) : (
        // "All" — group by business type so the customer can find
        // pharmacies, groceries and restaurants under their own
        // headers without scrolling through a hundred items.
        <SectionList
          sections={(() => {
            const groups: Record<string, Merchant[]> = {};
            for (const m of merchants) {
              const k = m.businessType || 'OTHER';
              if (!groups[k]) groups[k] = [];
              groups[k].push(m);
            }
            // Order: RESTAURANT first, then GROCERY, PHARMACY, STORE, OTHER.
            const order = ['RESTAURANT', 'GROCERY', 'PHARMACY', 'STORE', 'OTHER'];
            return order
              .map(k => ({
                title: SECTION_LABELS[k] || k,
                businessType: k,
                data: groups[k] || [],
              }))
              .filter(s => s.data.length > 0);
          })()}
          keyExtractor={m => m.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{padding: Spacing.lg, paddingBottom: cartLines.length > 0 ? 110 : Spacing.lg}}
          renderSectionHeader={({section}) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {SECTION_EMOJI[section.businessType] || '🛍️'}  {section.title}
              </Text>
              <Text style={styles.sectionCount}>
                {section.data.length} place{section.data.length === 1 ? '' : 's'}
              </Text>
            </View>
          )}
          renderItem={({item}) => (
            <MerchantCard
              merchant={item}
              onPress={() =>
                navigation.navigate('RestaurantDetail', {merchantId: item.id, merchant: item})
              }
            />
          )}
          ItemSeparatorComponent={() => <View style={{height: 12}} />}
          SectionSeparatorComponent={() => <View style={{height: 16}} />}
        />
      )}

      {/* Floating cart bar — appears when there are lines in the cart */}
      {cartLines.length > 0 && (
        <TouchableOpacity
          style={styles.cartBar}
          activeOpacity={0.9}
          onPress={() => navigation.navigate('FoodCart')}>
          <View style={styles.cartBadge}>
            <Text style={styles.cartBadgeText}>{itemCount}</Text>
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.cartLabel}>View cart</Text>
            <Text style={styles.cartSubtitle} numberOfLines={1}>
              {cartMerchant?.name || 'Food cart'}
            </Text>
          </View>
          <Text style={styles.cartTotal}>${total.toFixed(2)}</Text>
          <Icon name="chevron-right" size={22} color="#FFF" />
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
};

const MerchantCard = ({merchant, onPress}: {merchant: Merchant; onPress: () => void}) => {
  // Visual hierarchy:
  //  - Big hero image with closed-state overlay + rating chip pinned
  //    top-right (so the user can sort visually before reading)
  //  - Title row with name + price-range tier
  //  - Cuisine subtitle
  //  - Bottom strip: prep time / distance / min-order
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.card}>
      <View style={styles.cardHero}>
        {merchant.logo ? (
          <Image source={{uri: merchant.logo}} style={styles.cardImage} />
        ) : (
          <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
            <Icon name="restaurant" size={28} color="#FFF" />
          </View>
        )}
        {/* Gradient scrim so the overlay text + rating chip read on
            any image without us having to fetch a dominant colour. */}
        <View style={styles.cardScrim} />
        {merchant.rating != null && (
          <View style={styles.cardRatingChip}>
            <Icon name="star" size={11} color="#F59E0B" />
            <Text style={styles.cardRatingText}>{Number(merchant.rating).toFixed(1)}</Text>
            {merchant.ratingCount != null && (
              <Text style={styles.cardRatingCount}>({merchant.ratingCount})</Text>
            )}
          </View>
        )}
        {!merchant.isOpen && (
          <View style={styles.closedOverlay}>
            <Text style={styles.closedText}>CLOSED</Text>
          </View>
        )}
        {/* Distance pinned bottom-left over the image — saves vertical
            space below where prep time + min-order live. */}
        {merchant.distanceKm != null && (
          <View style={styles.cardDistanceChip}>
            <Icon name="place" size={11} color="#FFF" />
            <Text style={styles.cardDistanceText}>{merchant.distanceKm.toFixed(1)} km</Text>
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.cardTitle} numberOfLines={1}>{merchant.name}</Text>
          {merchant.priceRange && <Text style={styles.cardPrice}>{merchant.priceRange}</Text>}
        </View>
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          {(merchant.cuisine || []).slice(0, 3).join(' · ') || merchant.businessType}
        </Text>
        <View style={styles.cardMetaRow}>
          {merchant.avgPrepTimeMinutes != null && (
            <View style={styles.metaChip}>
              <Icon name="schedule" size={12} color={Colors.dark.textMuted} />
              <Text style={styles.metaText}>{merchant.avgPrepTimeMinutes} min</Text>
            </View>
          )}
          {merchant.minOrderAmount != null && Number(merchant.minOrderAmount) > 0 && (
            <View style={styles.metaChip}>
              <Text style={styles.metaText}>Min ${Number(merchant.minOrderAmount).toFixed(0)}</Text>
            </View>
          )}
          {(merchant.tags || []).slice(0, 2).map((t: string) => (
            <View key={t} style={[styles.metaChip, styles.metaChipTag]}>
              <Text style={[styles.metaText, {color: '#F97316'}]}>{t}</Text>
            </View>
          ))}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.dark.background},

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  headerTitle: {...Typography.titleLarge, color: Colors.dark.text, fontWeight: '700'},
  headerSubtitle: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 12 : 4,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  searchInput: {
    flex: 1,
    color: Colors.dark.text,
    ...Typography.bodyMedium,
    padding: 0,
  },

  filterRow: {marginBottom: Spacing.md},
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  filterPillActive: {backgroundColor: '#F97316', borderColor: '#F97316'},
  filterText: {...Typography.labelMedium, color: Colors.dark.textSecondary},
  filterTextActive: {color: '#FFF', fontWeight: '700'},

  loadingWrap: {flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8},
  loadingText: {...Typography.bodyMedium, color: Colors.dark.textMuted},

  emptyWrap: {flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8, padding: Spacing.lg},
  emptyTitle: {...Typography.titleMedium, color: Colors.dark.text, marginTop: 8},
  emptyText: {...Typography.bodyMedium, color: Colors.dark.textMuted},

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: Spacing.sm,
    paddingBottom: 10,
  },
  sectionTitle: {
    color: Colors.dark.text,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sectionCount: {
    color: Colors.dark.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },

  card: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  cardHero: {position: 'relative'},
  cardImage: {width: '100%', height: 160, backgroundColor: '#FFA94D'},
  cardScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
  },
  cardRatingChip: {
    position: 'absolute', top: 10, right: 10,
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 8, paddingVertical: 4,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: BorderRadius.full,
  },
  cardRatingText: {color: '#0F172A', fontSize: 12, fontWeight: '800'},
  cardRatingCount: {color: '#64748B', fontSize: 11, fontWeight: '500', marginLeft: 2},
  cardDistanceChip: {
    position: 'absolute', bottom: 10, left: 10,
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 8, paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: BorderRadius.full,
  },
  cardDistanceText: {color: '#FFF', fontSize: 11, fontWeight: '700'},
  metaChipTag: {
    backgroundColor: 'rgba(249,115,22,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(249,115,22,0.3)',
  },
  cardImagePlaceholder: {
    backgroundColor: '#F97316',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closedOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  closedText: {color: '#FFF', fontSize: 11, fontWeight: '700', letterSpacing: 1},

  cardBody: {padding: Spacing.lg, gap: 6},
  cardTitleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  cardTitle: {...Typography.titleMedium, color: Colors.dark.text, flex: 1, fontWeight: '700'},
  cardPrice: {...Typography.bodySmall, color: Colors.dark.textMuted, marginLeft: 8},
  cardSubtitle: {...Typography.bodySmall, color: Colors.dark.textMuted},
  cardMetaRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6},
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  metaText: {...Typography.bodySmall, color: Colors.dark.textSecondary, fontSize: 12},

  cartBar: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: Platform.OS === 'ios' ? 36 : 18,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F97316',
    borderRadius: BorderRadius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowOffset: {width: 0, height: 8},
    shadowRadius: 16,
  },
  cartBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadgeText: {color: '#F97316', fontWeight: '800', fontSize: 14},
  cartLabel: {color: '#FFF', fontWeight: '700', fontSize: 14},
  cartSubtitle: {color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 2},
  cartTotal: {color: '#FFF', fontWeight: '800', fontSize: 16},
});
