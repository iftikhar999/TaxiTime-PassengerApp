import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Dimensions,
  TextInput,
  Animated,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import apiClient from '../../services/apiClient';
import {useFoodCartStore} from '../../store/foodCartStore';

type Merchant = any;
type Category = {id: string; name: string; sequence?: number; parentId?: string | null};
type MenuItem = {
  id: string;
  name: string;
  description?: string;
  categoryId: string;
  price: number | string;
  discountPrice?: number | string | null;
  imageUrl?: string | null;
  prepTimeMinutes?: number | null;
  isPopular?: boolean;
  isAvailable?: boolean;
  tags?: string[];
  outOfStock?: boolean;
  trackInventory?: boolean;
  stockQuantity?: number;
  maxQuantity?: number | null;
  availableFromTime?: string | null;
  availableToTime?: string | null;
  availableDays?: string | null;
};

const {width: SCREEN_W} = Dimensions.get('window');
const HERO_HEIGHT = 240;

const FILTERS: {key: string; label: string; match: (it: MenuItem) => boolean}[] = [
  {key: 'all',        label: 'All',        match: () => true},
  {key: 'popular',    label: 'Popular',    match: (it) => !!it.isPopular},
  {key: 'discount',   label: 'On sale',    match: (it) => !!it.discountPrice && Number(it.discountPrice) < Number(it.price)},
  {key: 'veg',        label: 'Vegetarian', match: (it) => (it.tags || []).some(t => /veg/i.test(t))},
  {key: 'spicy',      label: 'Spicy',      match: (it) => (it.tags || []).some(t => /spicy/i.test(t))},
];

export const RestaurantDetailScreen = ({navigation, route}: any) => {
  const {merchantId, merchant: initial} = route.params || {};

  const [merchant, setMerchant] = useState<Merchant | null>(initial || null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const scrollRef = useRef<ScrollView>(null);
  const sectionOffsets = useRef<Record<string, number>>({});
  const scrollY = useRef(new Animated.Value(0)).current;

  const cartLines = useFoodCartStore(s => s.lines);
  const cartMerchant = useFoodCartStore(s => s.merchant);
  const addToCart = useFoodCartStore(s => s.add);
  const incLine = useFoodCartStore(s => s.inc);
  const decLine = useFoodCartStore(s => s.dec);

  // Fast lookup of "how many of this itemId are in the cart right now"
  const cartQtyByItem = useMemo(() => {
    const out: Record<string, number> = {};
    for (const l of cartLines) out[l.itemId] = l.qty;
    return out;
  }, [cartLines]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await apiClient.get(`/api/public/merchants/${merchantId}`);
        if (cancelled) return;
        const d = res.data?.data || {};
        if (d.merchant) setMerchant(d.merchant);
        // Only show top-level categories in the bottom nav. Sub-cats
        // are folded into their parent's section.
        const allCats: Category[] = d.categories || [];
        setCategories(allCats);
        setItems(d.items || []);
        const rootCats = allCats.filter(c => !c.parentId);
        if (rootCats[0]?.id) setActiveCategoryId(rootCats[0].id);
      } catch {
        if (!cancelled) Alert.alert('Error', 'Failed to load menu');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
  }, [merchantId]);

  // Build category buckets respecting parent → child structure: a top-
  // level cat collects items from itself + every descendant. The
  // passenger-side menu reads better as one big section per top-level
  // group than as a deeply nested tree.
  const itemsForRootCat = useMemo(() => {
    const childrenMap: Record<string, string[]> = {};
    for (const c of categories) {
      const k = c.parentId || c.id;
      if (!childrenMap[k]) childrenMap[k] = [];
      childrenMap[k].push(c.id);
    }
    const expand = (catId: string): string[] => {
      const stack = [catId];
      const seen = new Set<string>();
      const out: string[] = [];
      while (stack.length) {
        const c = stack.pop()!;
        if (seen.has(c)) continue;
        seen.add(c);
        out.push(c);
        for (const child of categories.filter(x => x.parentId === c)) stack.push(child.id);
      }
      return out;
    };
    const byCatId: Record<string, MenuItem[]> = {};
    for (const it of items) {
      const k = it.categoryId || '__';
      if (!byCatId[k]) byCatId[k] = [];
      byCatId[k].push(it);
    }
    const out: Record<string, MenuItem[]> = {};
    for (const root of categories.filter(c => !c.parentId)) {
      const ids = expand(root.id);
      out[root.id] = ids.flatMap(id => byCatId[id] || []);
    }
    return out;
  }, [categories, items]);

  // Apply search + filter on top of category grouping. Returns map of
  // rootCatId → matching items, dropping empty buckets so the user
  // doesn't see empty sections after filtering.
  const visibleItemsForRootCat = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filterFn = FILTERS.find(f => f.key === filter)?.match || (() => true);
    const out: Record<string, MenuItem[]> = {};
    for (const [catId, list] of Object.entries(itemsForRootCat)) {
      const filtered = list.filter(it => {
        if (!filterFn(it)) return false;
        if (q && !(it.name.toLowerCase().includes(q) || (it.description || '').toLowerCase().includes(q))) return false;
        return true;
      });
      if (filtered.length > 0) out[catId] = filtered;
    }
    return out;
  }, [itemsForRootCat, search, filter]);

  const rootCategories = useMemo(() => categories.filter(c => !c.parentId), [categories]);

  const handleAdd = (item: MenuItem) => {
    if (!merchant) return;
    if (item.outOfStock) {
      Alert.alert('Out of stock', 'This item is currently unavailable.');
      return;
    }
    if (cartMerchant && cartMerchant.id !== merchant.id && cartLines.length > 0) {
      Alert.alert(
        'Replace cart?',
        `You have items from ${cartMerchant.name}. Adding from ${merchant.name} will clear the existing cart.`,
        [
          {text: 'Cancel', style: 'cancel'},
          {
            text: 'Replace',
            style: 'destructive',
            onPress: () =>
              addToCart(
                {id: merchant.id, name: merchant.name, logo: merchant.logo, minOrderAmount: merchant.minOrderAmount, avgPrepTimeMinutes: merchant.avgPrepTimeMinutes},
                {itemId: item.id, name: item.name, price: Number(item.discountPrice ?? item.price), imageUrl: item.imageUrl || undefined, qty: 1},
              ),
          },
        ],
      );
      return;
    }
    // Respect per-item maxQuantity cap if the merchant set one.
    const max = item.maxQuantity ? Number(item.maxQuantity) : 99;
    const cur = cartQtyByItem[item.id] || 0;
    if (cur >= max) {
      Alert.alert('Limit reached', `Maximum ${max} per order for this item.`);
      return;
    }
    addToCart(
      {id: merchant.id, name: merchant.name, logo: merchant.logo, minOrderAmount: merchant.minOrderAmount, avgPrepTimeMinutes: merchant.avgPrepTimeMinutes},
      {itemId: item.id, name: item.name, price: Number(item.discountPrice ?? item.price), imageUrl: item.imageUrl || undefined, qty: 1},
    );
  };
  const handleInc = (item: MenuItem) => {
    const max = item.maxQuantity ? Number(item.maxQuantity) : 99;
    const cur = cartQtyByItem[item.id] || 0;
    if (cur >= max) {
      Alert.alert('Limit reached', `Maximum ${max} per order for this item.`);
      return;
    }
    incLine(item.id);
  };

  const cartCount = cartLines.reduce((s, l) => s + l.qty, 0);
  const cartTotal = cartLines.reduce((s, l) => s + l.qty * l.price, 0);

  // Sticky header opacity — fades in once the user has scrolled past
  // the hero so they always have a "back" button visible regardless
  // of how deep into the menu they are.
  const stickyOpacity = scrollY.interpolate({
    inputRange: [HERO_HEIGHT - 60, HERO_HEIGHT - 10],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  if (loading || !merchant) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator color="#F97316" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={[styles.container, {flex: 1}]}>
      <Animated.ScrollView
        ref={scrollRef as any}
        contentContainerStyle={{paddingBottom: cartCount > 0 ? 110 : 24}}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{nativeEvent: {contentOffset: {y: scrollY}}}],
          {useNativeDriver: false},
        )}>

        {/* Hero */}
        <View style={styles.hero}>
          {merchant.logo ? (
            <Image source={{uri: merchant.logo}} style={styles.heroImage} />
          ) : (
            <View style={[styles.heroImage, styles.heroPlaceholder]}>
              <Icon name="restaurant" size={56} color="#FFF" />
            </View>
          )}
          <View style={styles.heroOverlay} />
          <SafeAreaView edges={['top']} style={StyleSheet.absoluteFill}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Icon name="arrow-back" size={22} color="#FFF" />
            </TouchableOpacity>
          </SafeAreaView>
          <View style={styles.heroBody}>
            <Text style={styles.heroTitle}>{merchant.name}</Text>
            <Text style={styles.heroSubtitle} numberOfLines={1}>
              {(merchant.cuisine || []).slice(0, 4).join(' · ') || merchant.businessType}
            </Text>
            <View style={styles.heroChips}>
              {merchant.rating != null && (
                <View style={styles.heroChip}>
                  <Icon name="star" size={12} color="#F59E0B" />
                  <Text style={styles.heroChipText}>{Number(merchant.rating).toFixed(1)}{merchant.ratingCount ? ` (${merchant.ratingCount})` : ''}</Text>
                </View>
              )}
              {merchant.avgPrepTimeMinutes != null && (
                <View style={styles.heroChip}>
                  <Icon name="schedule" size={12} color="#FFF" />
                  <Text style={styles.heroChipText}>{merchant.avgPrepTimeMinutes} min prep</Text>
                </View>
              )}
              {merchant.minOrderAmount != null && Number(merchant.minOrderAmount) > 0 && (
                <View style={styles.heroChip}>
                  <Text style={styles.heroChipText}>Min ${Number(merchant.minOrderAmount).toFixed(0)}</Text>
                </View>
              )}
              {!merchant.isOpen && (
                <View style={[styles.heroChip, {backgroundColor: 'rgba(220,38,38,0.85)'}]}>
                  <Text style={[styles.heroChipText, {fontWeight: '800'}]}>CLOSED</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Search + filter chips */}
        <View style={styles.searchRow}>
          <Icon name="search" size={18} color={Colors.dark.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search the menu"
            placeholderTextColor={Colors.dark.textMuted}
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={{top:10,bottom:10,left:10,right:10}}>
              <Icon name="close" size={18} color={Colors.dark.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {FILTERS.map(f => {
            const active = filter === f.key;
            return (
              <TouchableOpacity key={f.key} onPress={() => setFilter(f.key)}
                style={[styles.filterPill, active && styles.filterPillActive]}>
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Sticky-ish category nav. Renders only top-level categories. */}
        <View style={styles.categoryNav}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal: Spacing.lg, gap: 8}}>
            {rootCategories.map(c => (
              <TouchableOpacity
                key={c.id}
                onPress={() => {
                  setActiveCategoryId(c.id);
                  const off = sectionOffsets.current[c.id];
                  if (off != null) (scrollRef.current as any)?.scrollTo({y: off - 60, animated: true});
                }}
                style={[styles.categoryPill, activeCategoryId === c.id && styles.categoryPillActive]}>
                <Text style={[styles.categoryText, activeCategoryId === c.id && styles.categoryTextActive]}>
                  {c.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Menu */}
        {Object.keys(visibleItemsForRootCat).length === 0 ? (
          <View style={styles.emptyWrap}>
            <Icon name="search-off" size={40} color={Colors.dark.textMuted} />
            <Text style={styles.emptyTitle}>Nothing found</Text>
            <Text style={styles.emptyText}>Try a different search or filter.</Text>
          </View>
        ) : (
          rootCategories.map(c => {
            const list = visibleItemsForRootCat[c.id];
            if (!list || list.length === 0) return null;
            return (
              <View
                key={c.id}
                onLayout={e => {
                  sectionOffsets.current[c.id] = e.nativeEvent.layout.y;
                }}>
                <Text style={styles.sectionTitle}>{c.name}</Text>
                {list.map(item => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    qtyInCart={cartQtyByItem[item.id] || 0}
                    onAdd={() => handleAdd(item)}
                    onInc={() => handleInc(item)}
                    onDec={() => decLine(item.id)}
                  />
                ))}
              </View>
            );
          })
        )}
      </Animated.ScrollView>

      {/* Floating sticky header — fades in on scroll past hero. Always
          gives the user a back button + merchant name handle even when
          they're 30 items deep into the menu. */}
      <Animated.View
        style={[styles.stickyHeader, {opacity: stickyOpacity}]}
        pointerEvents={'box-none'}>
        <SafeAreaView edges={['top']}>
          <View style={styles.stickyRow}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.stickyBackBtn}>
              <Icon name="arrow-back" size={22} color={Colors.dark.text} />
            </TouchableOpacity>
            <Text style={styles.stickyTitle} numberOfLines={1}>{merchant.name}</Text>
            <View style={{width: 40}} />
          </View>
        </SafeAreaView>
      </Animated.View>

      {cartCount > 0 && (
        <TouchableOpacity
          style={styles.cartBar}
          activeOpacity={0.9}
          onPress={() => navigation.navigate('FoodCart')}>
          <View style={styles.cartBadge}>
            <Text style={styles.cartBadgeText}>{cartCount}</Text>
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.cartLabel}>View cart</Text>
            <Text style={styles.cartSubtitle} numberOfLines={1}>
              {cartMerchant?.name || merchant.name}
            </Text>
          </View>
          <Text style={styles.cartTotal}>${cartTotal.toFixed(2)}</Text>
          <Icon name="chevron-right" size={22} color="#FFF" />
        </TouchableOpacity>
      )}
    </View>
  );
};

const ItemRow = ({
  item, qtyInCart, onAdd, onInc, onDec,
}: {item: MenuItem; qtyInCart: number; onAdd: () => void; onInc: () => void; onDec: () => void}) => {
  const price = Number(item.price);
  const dPrice = item.discountPrice != null ? Number(item.discountPrice) : null;
  const hasDiscount = dPrice != null && dPrice > 0 && dPrice < price;
  const off = hasDiscount ? Math.round(((price - dPrice!) / price) * 100) : 0;
  const oos = !!item.outOfStock || !item.isAvailable;
  const inCart = qtyInCart > 0;

  return (
    <View style={[styles.itemRow, oos && {opacity: 0.5}]}>
      <View style={{flex: 1}}>
        <View style={styles.itemTitleRow}>
          <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
          {item.isPopular && (
            <View style={styles.popularChip}>
              <Icon name="local-fire-department" size={11} color="#FFF" />
              <Text style={styles.popularText}>Popular</Text>
            </View>
          )}
          {hasDiscount && (
            <View style={styles.saleChip}>
              <Text style={styles.saleText}>−{off}%</Text>
            </View>
          )}
          {(item.availableFromTime && item.availableToTime) && (
            <View style={styles.windowChip}>
              <Icon name="schedule" size={10} color="#0EA5E9" />
              <Text style={styles.windowText}>{item.availableFromTime}–{item.availableToTime}</Text>
            </View>
          )}
        </View>
        {item.description && (
          <Text style={styles.itemDesc} numberOfLines={2}>{item.description}</Text>
        )}
        <View style={styles.itemPriceRow}>
          {hasDiscount ? (
            <>
              <Text style={styles.itemPriceSale}>${dPrice!.toFixed(2)}</Text>
              <Text style={styles.itemPriceStrike}>${price.toFixed(2)}</Text>
            </>
          ) : (
            <Text style={styles.itemPrice}>${price.toFixed(2)}</Text>
          )}
          {item.prepTimeMinutes != null && (
            <Text style={styles.itemPrep}>· {item.prepTimeMinutes} min</Text>
          )}
          {oos && (
            <Text style={styles.itemPrep}>· Out of stock</Text>
          )}
        </View>
      </View>
      <View style={styles.itemRight}>
        {item.imageUrl ? (
          <Image source={{uri: item.imageUrl}} style={styles.itemImage} />
        ) : (
          <View style={[styles.itemImage, styles.itemImagePlaceholder]}>
            <Icon name="restaurant" size={20} color="#FFF" />
          </View>
        )}

        {/* Add button OR inline qty controls when the item's already in cart */}
        {inCart ? (
          <View style={styles.qtyControlAbsolute}>
            <TouchableOpacity onPress={onDec} style={styles.qtyBtn}>
              <Icon name={qtyInCart === 1 ? 'delete-outline' : 'remove'} size={16} color="#F97316" />
            </TouchableOpacity>
            <Text style={styles.qtyText}>{qtyInCart}</Text>
            <TouchableOpacity onPress={onInc} style={styles.qtyBtn} disabled={oos}>
              <Icon name="add" size={16} color="#F97316" />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity onPress={onAdd} style={styles.addBtn} disabled={oos}>
            <Icon name="add" size={20} color="#F97316" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.dark.background},
  loadingWrap: {flex: 1, justifyContent: 'center', alignItems: 'center'},

  hero: {
    width: SCREEN_W,
    height: HERO_HEIGHT,
    position: 'relative',
  },
  heroImage: {width: '100%', height: '100%', backgroundColor: '#F97316'},
  heroPlaceholder: {justifyContent: 'center', alignItems: 'center'},
  heroOverlay: {...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)'},
  backBtn: {
    margin: 12,
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center', alignItems: 'center',
  },
  heroBody: {position: 'absolute', bottom: 16, left: 16, right: 16},
  heroTitle: {color: '#FFF', fontSize: 28, fontWeight: '800', letterSpacing: -0.4},
  heroSubtitle: {color: 'rgba(255,255,255,0.85)', fontSize: 14, marginTop: 4},
  heroChips: {flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap'},
  heroChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  heroChipText: {color: '#FFF', fontSize: 12, fontWeight: '600'},

  // Sticky header that floats over the scroll once the hero is offscreen.
  stickyHeader: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10,
    backgroundColor: Colors.dark.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  stickyRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 10, gap: 8,
  },
  stickyBackBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.dark.surface,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  stickyTitle: {flex: 1, ...Typography.titleMedium, color: Colors.dark.text, fontWeight: '700'},

  searchRow: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: Spacing.lg, marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md, paddingVertical: 10,
    backgroundColor: Colors.dark.surface, borderRadius: BorderRadius.lg, gap: 10,
    borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.08)',
  },
  searchInput: {
    flex: 1, color: Colors.dark.text,
    ...Typography.bodyMedium, padding: 0,
  },
  filterRow: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, gap: 8},
  filterPill: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  filterPillActive: {backgroundColor: '#F97316', borderColor: '#F97316'},
  filterText: {...Typography.labelMedium, color: Colors.dark.textSecondary, fontSize: 13},
  filterTextActive: {color: '#FFF', fontWeight: '700'},

  categoryNav: {
    backgroundColor: Colors.dark.background,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  categoryPill: {
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1, borderColor: Colors.dark.border,
  },
  categoryPillActive: {backgroundColor: '#F97316', borderColor: '#F97316'},
  categoryText: {...Typography.labelMedium, color: Colors.dark.textSecondary},
  categoryTextActive: {color: '#FFF', fontWeight: '700'},

  sectionTitle: {
    ...Typography.titleMedium, color: Colors.dark.text,
    paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg, paddingBottom: 6,
    fontWeight: '700',
  },

  itemRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  itemTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap'},
  itemName: {...Typography.bodyLarge, color: Colors.dark.text, fontWeight: '600', flexShrink: 1},
  itemDesc: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 4, lineHeight: 18},
  itemPriceRow: {flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap'},
  itemPrice: {...Typography.bodyMedium, color: Colors.dark.text, fontWeight: '700'},
  itemPriceSale: {...Typography.bodyMedium, color: '#F97316', fontWeight: '800'},
  itemPriceStrike: {...Typography.bodySmall, color: Colors.dark.textMuted, fontWeight: '500', textDecorationLine: 'line-through'},
  itemPrep: {...Typography.bodySmall, color: Colors.dark.textMuted},
  popularChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: '#F59E0B', paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  popularText: {color: '#FFF', fontSize: 10, fontWeight: '700', letterSpacing: 0.4},
  saleChip: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  saleText: {color: '#FFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.3},
  windowChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(14,165,233,0.12)',
    borderWidth: 1, borderColor: 'rgba(14,165,233,0.35)',
  },
  windowText: {color: '#0EA5E9', fontSize: 10, fontWeight: '700'},

  itemRight: {alignItems: 'center', gap: 6, position: 'relative', minWidth: 84},
  itemImage: {width: 84, height: 84, borderRadius: BorderRadius.md, backgroundColor: '#F97316'},
  itemImagePlaceholder: {justifyContent: 'center', alignItems: 'center'},
  addBtn: {
    position: 'absolute', right: -8, bottom: -8,
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: '#F97316',
    elevation: 4, shadowColor: '#000', shadowOpacity: 0.2,
    shadowOffset: {width: 0, height: 2}, shadowRadius: 4,
  },
  // Inline qty pill — replaces the Add button when the item is already
  // in the cart. Pressing − removes one (or removes the line entirely
  // when qty would hit 0); the icon switches to a trash on qty=1.
  qtyControlAbsolute: {
    position: 'absolute', right: -8, bottom: -8,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF',
    borderWidth: 2, borderColor: '#F97316',
    borderRadius: 999,
    elevation: 4, shadowColor: '#000', shadowOpacity: 0.2,
    shadowOffset: {width: 0, height: 2}, shadowRadius: 4,
    paddingHorizontal: 4,
  },
  qtyBtn: {width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center'},
  qtyText: {color: '#F97316', fontWeight: '800', fontSize: 14, paddingHorizontal: 6, minWidth: 18, textAlign: 'center'},

  emptyWrap: {alignItems: 'center', padding: Spacing.xl, gap: 8},
  emptyTitle: {...Typography.titleMedium, color: Colors.dark.text},
  emptyText: {...Typography.bodyMedium, color: Colors.dark.textMuted, textAlign: 'center'},

  cartBar: {
    position: 'absolute',
    left: Spacing.lg, right: Spacing.lg, bottom: 18,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F97316', borderRadius: BorderRadius.lg,
    paddingHorizontal: 14, paddingVertical: 12, gap: 12,
    elevation: 6, shadowColor: '#000', shadowOpacity: 0.3,
    shadowOffset: {width: 0, height: 8}, shadowRadius: 16,
  },
  cartBadge: {width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center'},
  cartBadgeText: {color: '#F97316', fontWeight: '800', fontSize: 14},
  cartLabel: {color: '#FFF', fontWeight: '700', fontSize: 14},
  cartSubtitle: {color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 2},
  cartTotal: {color: '#FFF', fontWeight: '800', fontSize: 16},
});
