import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import {useFoodCartStore} from '../../store/foodCartStore';

export const FoodCartScreen = ({navigation}: any) => {
  const merchant = useFoodCartStore(s => s.merchant);
  const lines = useFoodCartStore(s => s.lines);
  const inc = useFoodCartStore(s => s.inc);
  const dec = useFoodCartStore(s => s.dec);
  const remove = useFoodCartStore(s => s.remove);
  const clear = useFoodCartStore(s => s.clear);

  const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0);
  const minOrder = merchant?.minOrderAmount ?? 0;
  const meetsMin = subtotal >= (minOrder || 0);

  const handleClear = () => {
    Alert.alert('Clear cart?', 'All items will be removed.', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Clear', style: 'destructive', onPress: clear},
    ]);
  };

  if (!merchant || lines.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <Header title="Your cart" onBack={() => navigation.goBack()} />
        <View style={styles.emptyWrap}>
          <Icon name="shopping-cart" size={56} color={Colors.dark.textMuted} />
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptyText}>Pick a restaurant and add some items.</Text>
          <TouchableOpacity
            style={styles.browseBtn}
            onPress={() => navigation.replace('FoodMerchants')}>
            <Text style={styles.browseBtnText}>Browse restaurants</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Header title="Your cart" onBack={() => navigation.goBack()} actionLabel="Clear" onAction={handleClear} />

      {/* Restaurant strip */}
      <View style={styles.merchantStrip}>
        {merchant.logo ? (
          <Image source={{uri: merchant.logo}} style={styles.merchantLogo} />
        ) : (
          <View style={[styles.merchantLogo, styles.merchantLogoPh]}>
            <Icon name="restaurant" size={20} color="#FFF" />
          </View>
        )}
        <View style={{flex: 1}}>
          <Text style={styles.merchantName}>{merchant.name}</Text>
          {merchant.avgPrepTimeMinutes != null && (
            <Text style={styles.merchantHint}>
              <Icon name="schedule" size={11} color={Colors.dark.textMuted} /> {merchant.avgPrepTimeMinutes} min prep
            </Text>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={{paddingBottom: 120}}>
        {/* Lines */}
        {lines.map(l => (
          <View key={l.itemId} style={styles.lineRow}>
            {l.imageUrl ? (
              <Image source={{uri: l.imageUrl}} style={styles.lineImg} />
            ) : (
              <View style={[styles.lineImg, styles.lineImgPh]}>
                <Icon name="restaurant" size={20} color="#FFF" />
              </View>
            )}
            <View style={{flex: 1}}>
              <Text style={styles.lineName} numberOfLines={1}>{l.name}</Text>
              <Text style={styles.linePrice}>${l.price.toFixed(2)} each</Text>
              {!!l.notes && <Text style={styles.lineNotes} numberOfLines={1}>Note: {l.notes}</Text>}
            </View>
            <View style={styles.qtyControl}>
              <TouchableOpacity onPress={() => dec(l.itemId)} style={styles.qtyBtn}>
                <Icon name="remove" size={18} color="#F97316" />
              </TouchableOpacity>
              <Text style={styles.qtyText}>{l.qty}</Text>
              <TouchableOpacity onPress={() => inc(l.itemId)} style={styles.qtyBtn}>
                <Icon name="add" size={18} color="#F97316" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => remove(l.itemId)} style={styles.removeBtn} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <Icon name="delete-outline" size={18} color={Colors.dark.textMuted} />
            </TouchableOpacity>
          </View>
        ))}

        {/* Totals */}
        <View style={styles.totalsBox}>
          <Row label="Subtotal" value={`$${subtotal.toFixed(2)}`} />
          {minOrder > 0 && (
            <Row
              label="Minimum order"
              value={`$${Number(minOrder).toFixed(2)}`}
              tone={meetsMin ? 'ok' : 'warn'}
            />
          )}
          <View style={styles.divider} />
          <Row label="Total" value={`$${subtotal.toFixed(2)}`} bold />
          {!meetsMin && (
            <Text style={styles.warnText}>
              Add ${(Number(minOrder) - subtotal).toFixed(2)} more to meet the minimum order.
            </Text>
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View>
          <Text style={styles.footerLabel}>Total</Text>
          <Text style={styles.footerTotal}>${subtotal.toFixed(2)}</Text>
        </View>
        <TouchableOpacity
          style={[styles.checkoutBtn, !meetsMin && styles.checkoutBtnDisabled]}
          disabled={!meetsMin}
          onPress={() => navigation.navigate('FoodCheckout')}>
          <Text style={styles.checkoutText}>Checkout</Text>
          <Icon name="arrow-forward" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const Header = ({title, onBack, actionLabel, onAction}: any) => (
  <View style={styles.header}>
    <TouchableOpacity onPress={onBack} style={styles.iconBtn}>
      <Icon name="arrow-back" size={22} color={Colors.dark.text} />
    </TouchableOpacity>
    <Text style={styles.headerTitle}>{title}</Text>
    {actionLabel ? (
      <TouchableOpacity onPress={onAction}>
        <Text style={styles.headerAction}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : <View style={{width: 60}} />}
  </View>
);

const Row = ({label, value, bold, tone}: {label: string; value: string; bold?: boolean; tone?: 'ok' | 'warn'}) => (
  <View style={styles.row}>
    <Text style={[styles.rowLabel, bold && {color: Colors.dark.text, fontWeight: '700'}]}>{label}</Text>
    <Text style={[
      styles.rowValue,
      bold && {fontWeight: '800', fontSize: 18},
      tone === 'warn' && {color: '#F97316'},
      tone === 'ok' && {color: '#10B981'},
    ]}>{value}</Text>
  </View>
);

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
  headerTitle: {flex: 1, ...Typography.titleLarge, color: Colors.dark.text, fontWeight: '700'},
  headerAction: {...Typography.labelLarge, color: '#F97316', fontWeight: '600'},

  merchantStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  merchantLogo: {width: 44, height: 44, borderRadius: 22, backgroundColor: '#F97316'},
  merchantLogoPh: {justifyContent: 'center', alignItems: 'center'},
  merchantName: {...Typography.titleSmall, color: Colors.dark.text, fontWeight: '700'},
  merchantHint: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},

  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  lineImg: {width: 56, height: 56, borderRadius: BorderRadius.md, backgroundColor: '#F97316'},
  lineImgPh: {justifyContent: 'center', alignItems: 'center'},
  lineName: {...Typography.bodyMedium, color: Colors.dark.text, fontWeight: '600'},
  linePrice: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},
  lineNotes: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2, fontStyle: 'italic'},

  qtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(249,115,22,0.12)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  qtyBtn: {width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center'},
  qtyText: {color: '#FFF', fontWeight: '700', fontSize: 14, paddingHorizontal: 8},
  removeBtn: {padding: 4},

  totalsBox: {
    margin: Spacing.lg,
    padding: Spacing.lg,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  rowLabel: {...Typography.bodyMedium, color: Colors.dark.textMuted},
  rowValue: {...Typography.bodyMedium, color: Colors.dark.text, fontWeight: '600'},
  divider: {height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 4},
  warnText: {...Typography.bodySmall, color: '#F97316', marginTop: 4},

  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: 24,
    backgroundColor: Colors.dark.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    gap: Spacing.md,
  },
  footerLabel: {...Typography.bodySmall, color: Colors.dark.textMuted},
  footerTotal: {...Typography.titleLarge, color: Colors.dark.text, fontWeight: '800'},
  checkoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
    borderRadius: BorderRadius.md,
    paddingVertical: 14,
    gap: 8,
  },
  checkoutBtnDisabled: {opacity: 0.5},
  checkoutText: {color: '#FFF', fontWeight: '700', fontSize: 16},

  emptyWrap: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xl, gap: 8},
  emptyTitle: {...Typography.titleMedium, color: Colors.dark.text, marginTop: 8},
  emptyText: {...Typography.bodyMedium, color: Colors.dark.textMuted, textAlign: 'center'},
  browseBtn: {marginTop: 16, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#F97316', borderRadius: BorderRadius.md},
  browseBtnText: {color: '#FFF', fontWeight: '700'},
});
