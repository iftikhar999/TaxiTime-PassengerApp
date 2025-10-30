import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as Animatable from 'react-native-animatable';
import Toast from 'react-native-toast-message';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import walletService from '../services/walletService';

const WalletScreen = ({ navigation }) => {
  const [balance, setBalance] = useState(0);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadWalletData();
  }, []);

  const loadWalletData = async () => {
    try {
      setLoading(true);
      
      // Load balance
      const balanceResult = await walletService.getBalance();
      if (balanceResult.success) {
        setBalance(balanceResult.balance);
      }

      // Load payment methods
      const methodsResult = await walletService.getPaymentMethods();
      if (methodsResult.success) {
        setPaymentMethods(methodsResult.methods);
      }

      // Load recent transactions
      const transactionsResult = await walletService.getTransactions(1, 10);
      if (transactionsResult.success) {
        setRecentTransactions(transactionsResult.transactions);
      }
    } catch (error) {
      console.error('Error loading wallet data:', error);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'Failed to load wallet data',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadWalletData();
  };

  const handleAddMoney = async () => {
    Alert.prompt(
      'Add Money',
      'Enter amount to add to your wallet:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add',
          onPress: async (amount) => {
            const value = Number.parseFloat(amount);
            if (!Number.isNaN(value) && value > 0) {
              try {
                const result = await walletService.addMoney(value);
                if (result.success) {
                  setBalance(result.balance);
                  Toast.show({
                    type: 'success',
                    text1: 'Success',
                    text2: `$${value.toFixed(2)} added to your wallet!`,
                  });
                } else {
                  Toast.show({
                    type: 'error',
                    text1: 'Error',
                    text2: result.error || 'Failed to add money',
                  });
                }
              } catch (error) {
                console.error('Add money error:', error);
                Toast.show({
                  type: 'error',
                  text1: 'Error',
                  text2: 'Failed to add money to wallet',
                });
              }
            }
          },
        },
      ],
      'plain-text',
      '',
      'numeric'
    );
  };

  const handleAddPaymentMethod = () => {
    navigation.navigate('AddPaymentMethod');
  };

  const handleSetDefault = (id) => {
    setPaymentMethods(
      paymentMethods.map((method) => ({
        ...method,
        isDefault: method.id === id,
      }))
    );
  };

  const handleRemovePaymentMethod = (id) => {
    Alert.alert(
      'Remove Payment Method',
      'Are you sure you want to remove this payment method?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            setPaymentMethods(paymentMethods.filter((method) => method.id !== id));
          },
        },
      ]
    );
  };

  const getCardIcon = (brand) => {
    switch (brand.toLowerCase()) {
      case 'visa':
        return 'credit-card';
      case 'mastercard':
        return 'credit-card';
      case 'amex':
        return 'credit-card';
      default:
        return 'credit-card';
    }
  };

  const getTransactionIcon = (type) => {
    switch (type) {
      case 'ride':
        return 'local-taxi';
      case 'topup':
        return 'account-balance-wallet';
      case 'refund':
        return 'refresh';
      default:
        return 'attach-money';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Wallet</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {/* Balance Card */}
        <Animatable.View
          animation="fadeInDown"
          delay={100}
          style={styles.balanceCard}
        >
          <Text style={styles.balanceLabel}>Available Balance</Text>
          <Text style={styles.balanceAmount}>${balance.toFixed(2)}</Text>
          <TouchableOpacity
            style={styles.addMoneyButton}
            onPress={handleAddMoney}
          >
            <Icon name="add" size={20} color={colors.surface} />
            <Text style={styles.addMoneyText}>Add Money</Text>
          </TouchableOpacity>
        </Animatable.View>

        {/* Payment Methods Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Payment Methods</Text>
            <TouchableOpacity onPress={handleAddPaymentMethod}>
              <Text style={styles.addButton}>+ Add</Text>
            </TouchableOpacity>
          </View>

          {paymentMethods.map((method, index) => (
            <Animatable.View
              key={method.id}
              animation="fadeInUp"
              delay={200 + index * 100}
              style={styles.paymentMethodCard}
            >
              {method.type === 'card' ? (
                <>
                  <View style={styles.paymentMethodLeft}>
                    <View style={styles.cardIconContainer}>
                      <Icon
                        name={getCardIcon(method.brand)}
                        size={24}
                        color={colors.primary}
                      />
                    </View>
                    <View>
                      <Text style={styles.paymentMethodTitle}>
                        {method.brand} •••• {method.last4}
                      </Text>
                      {method.isDefault && (
                        <Text style={styles.defaultBadge}>Default</Text>
                      )}
                    </View>
                  </View>
                  <View style={styles.paymentMethodActions}>
                    {!method.isDefault && (
                      <TouchableOpacity
                        onPress={() => handleSetDefault(method.id)}
                      >
                        <Text style={styles.actionText}>Set Default</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      onPress={() => handleRemovePaymentMethod(method.id)}
                    >
                      <Icon name="delete" size={20} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.paymentMethodLeft}>
                    <View style={styles.cardIconContainer}>
                      <Icon name="account-balance" size={24} color={colors.primary} />
                    </View>
                    <View>
                      <Text style={styles.paymentMethodTitle}>PayPal</Text>
                      <Text style={styles.paymentMethodSubtitle}>
                        {method.email}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleRemovePaymentMethod(method.id)}
                  >
                    <Icon name="delete" size={20} color={colors.danger} />
                  </TouchableOpacity>
                </>
              )}
            </Animatable.View>
          ))}
        </View>

        {/* Recent Transactions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>

          {recentTransactions.map((transaction, index) => (
            <Animatable.View
              key={transaction.id}
              animation="fadeInUp"
              delay={400 + index * 100}
              style={styles.transactionCard}
            >
              <View style={styles.transactionLeft}>
                <View
                  style={[
                    styles.transactionIconContainer,
                    {
                      backgroundColor:
                        transaction.amount > 0
                          ? colors.successLight
                          : colors.backgroundAlt,
                    },
                  ]}
                >
                  <Icon
                    name={getTransactionIcon(transaction.type)}
                    size={20}
                    color={
                      transaction.amount > 0 ? colors.success : colors.text
                    }
                  />
                </View>
                <View>
                  <Text style={styles.transactionTitle}>
                    {transaction.description}
                  </Text>
                  <Text style={styles.transactionDate}>{transaction.date}</Text>
                </View>
              </View>
              <Text
                style={[
                  styles.transactionAmount,
                  {
                    color:
                      transaction.amount > 0 ? colors.success : colors.text,
                  },
                ]}
              >
                {transaction.amount > 0 ? '+' : ''}${Math.abs(transaction.amount).toFixed(2)}
              </Text>
            </Animatable.View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backButton: {
    padding: spacing.xs,
  },
  headerTitle: {
    ...typography.h2,
  },
  placeholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  balanceCard: {
    backgroundColor: colors.primary,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.md,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    ...shadows.md,
  },
  balanceLabel: {
    ...typography.body,
    color: colors.surface,
    opacity: 0.9,
    marginBottom: spacing.xs,
  },
  balanceAmount: {
    ...typography.h1,
    fontSize: 42,
    color: colors.surface,
    marginBottom: spacing.lg,
  },
  addMoneyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    alignSelf: 'flex-start',
  },
  addMoneyText: {
    ...typography.button,
    color: colors.surface,
    marginLeft: spacing.xs,
  },
  section: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.h3,
  },
  addButton: {
    ...typography.button,
    color: colors.primary,
  },
  paymentMethodCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  paymentMethodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  cardIconContainer: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundAlt,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  paymentMethodTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  paymentMethodSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  defaultBadge: {
    ...typography.caption,
    color: colors.success,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  paymentMethodActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  actionText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  transactionCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  transactionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  transactionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  transactionTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  transactionDate: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  transactionAmount: {
    ...typography.h4,
    fontWeight: '600',
  },
});

WalletScreen.propTypes = {
  navigation: PropTypes.object.isRequired,
};

export default WalletScreen;
