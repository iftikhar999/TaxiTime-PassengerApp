/**
 * Wallet and Payment Service
 * Handles wallet balance, transactions, payment methods, and payment processing
 */

import apiClient from './apiClient';
import { API_ENDPOINTS } from '../config/api';

/**
 * Get wallet balance
 * @returns {Promise<Object>}
 */
export const getWalletBalance = async () => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.PAYMENTS.WALLET.BALANCE);
    
    return {
      success: true,
      balance: response.data.balance || response.data.data?.balance || 0,
      currency: response.data.currency || 'USD',
    };
  } catch (error) {
    console.error('Error fetching wallet balance:', error);
    return {
      success: false,
      balance: 0,
      currency: 'USD',
      error: error.message,
    };
  }
};

/**
 * Get wallet transaction history
 * @param {number} page - Page number
 * @param {number} limit - Items per page
 * @param {string} type - Transaction type filter (credit/debit/all)
 * @returns {Promise<Object>}
 */
export const getWalletTransactions = async (page = 1, limit = 20, type = 'all') => {
  try {
    const params = { page, limit };
    if (type !== 'all') {
      params.type = type;
    }

    const response = await apiClient.get(API_ENDPOINTS.PAYMENTS.WALLET.TRANSACTIONS, { params });
    
    return {
      success: true,
      transactions: response.data.transactions || response.data.data || [],
      pagination: {
        page: response.data.page || page,
        limit: response.data.limit || limit,
        total: response.data.total || 0,
        totalPages: response.data.totalPages || 1,
      },
    };
  } catch (error) {
    console.error('Error fetching wallet transactions:', error);
    return {
      success: false,
      transactions: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      error: error.message,
    };
  }
};

/**
 * Add money to wallet
 * @param {number} amount - Amount to add
 * @param {string} paymentMethodId - Payment method ID
 * @returns {Promise<Object>}
 */
export const addMoneyToWallet = async (amount, paymentMethodId) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.PAYMENTS.WALLET.ADD, {
      amount,
      paymentMethodId,
    });
    
    return {
      success: true,
      transaction: response.data.transaction || response.data.data,
      newBalance: response.data.balance || response.data.newBalance,
      message: response.data.message || 'Money added successfully',
    };
  } catch (error) {
    console.error('Error adding money to wallet:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to add money to wallet',
    };
  }
};

/**
 * Withdraw money from wallet
 * @param {number} amount - Amount to withdraw
 * @param {Object} bankDetails - Bank account details
 * @returns {Promise<Object>}
 */
export const withdrawFromWallet = async (amount, bankDetails) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.PAYMENTS.WALLET.WITHDRAW, {
      amount,
      bankDetails,
    });
    
    return {
      success: true,
      transaction: response.data.transaction || response.data.data,
      newBalance: response.data.balance || response.data.newBalance,
      message: response.data.message || 'Withdrawal request submitted',
    };
  } catch (error) {
    console.error('Error withdrawing from wallet:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to process withdrawal',
    };
  }
};

/**
 * Get saved payment methods
 * @returns {Promise<Object>}
 */
export const getPaymentMethods = async () => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.PAYMENTS.METHODS);
    
    return {
      success: true,
      paymentMethods: response.data.paymentMethods || response.data.data || [],
    };
  } catch (error) {
    console.error('Error fetching payment methods:', error);
    return {
      success: false,
      paymentMethods: [],
      error: error.message,
    };
  }
};

/**
 * Add new payment method
 * @param {Object} paymentMethodData - Payment method details
 * @returns {Promise<Object>}
 */
export const addPaymentMethod = async (paymentMethodData) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.PAYMENTS.METHODS, paymentMethodData);
    
    return {
      success: true,
      paymentMethod: response.data.paymentMethod || response.data.data,
      message: response.data.message || 'Payment method added successfully',
    };
  } catch (error) {
    console.error('Error adding payment method:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to add payment method',
    };
  }
};

/**
 * Delete payment method
 * @param {string} paymentMethodId - Payment method ID
 * @returns {Promise<Object>}
 */
export const deletePaymentMethod = async (paymentMethodId) => {
  try {
    const response = await apiClient.delete(`${API_ENDPOINTS.PAYMENTS.METHODS}/${paymentMethodId}`);
    
    return {
      success: true,
      message: response.data.message || 'Payment method deleted successfully',
    };
  } catch (error) {
    console.error('Error deleting payment method:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to delete payment method',
    };
  }
};

/**
 * Set default payment method
 * @param {string} paymentMethodId - Payment method ID
 * @returns {Promise<Object>}
 */
export const setDefaultPaymentMethod = async (paymentMethodId) => {
  try {
    const response = await apiClient.put(`${API_ENDPOINTS.PAYMENTS.METHODS}/${paymentMethodId}/default`);
    
    return {
      success: true,
      message: response.data.message || 'Default payment method updated',
    };
  } catch (error) {
    console.error('Error setting default payment method:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to set default payment method',
    };
  }
};

/**
 * Process payment for a ride
 * @param {string} rideId - Ride ID
 * @param {string} paymentMethodId - Payment method ID (or 'wallet')
 * @param {number} amount - Payment amount
 * @param {number} tip - Tip amount (optional)
 * @returns {Promise<Object>}
 */
export const processRidePayment = async (rideId, paymentMethodId, amount, tip = 0) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.PAYMENTS.PROCESS, {
      rideId,
      paymentMethodId,
      amount,
      tip,
    });
    
    return {
      success: true,
      payment: response.data.payment || response.data.data,
      message: response.data.message || 'Payment processed successfully',
    };
  } catch (error) {
    console.error('Error processing ride payment:', error);
    return {
      success: false,
      error: error.message,
      message: 'Payment processing failed',
    };
  }
};

/**
 * Get payment history
 * @param {number} page - Page number
 * @param {number} limit - Items per page
 * @returns {Promise<Object>}
 */
export const getPaymentHistory = async (page = 1, limit = 20) => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.PAYMENTS.HISTORY, {
      params: { page, limit },
    });
    
    return {
      success: true,
      payments: response.data.payments || response.data.data || [],
      pagination: {
        page: response.data.page || page,
        limit: response.data.limit || limit,
        total: response.data.total || 0,
        totalPages: response.data.totalPages || 1,
      },
    };
  } catch (error) {
    console.error('Error fetching payment history:', error);
    return {
      success: false,
      payments: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      error: error.message,
    };
  }
};

/**
 * Apply promo code
 * @param {string} promoCode - Promo code
 * @param {string} rideId - Ride ID (optional)
 * @returns {Promise<Object>}
 */
export const applyPromoCode = async (promoCode, rideId = null) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.PAYMENTS.PROMO, {
      promoCode,
      rideId,
    });
    
    return {
      success: true,
      discount: response.data.discount || response.data.data,
      message: response.data.message || 'Promo code applied successfully',
    };
  } catch (error) {
    console.error('Error applying promo code:', error);
    return {
      success: false,
      error: error.message,
      message: error.message || 'Invalid promo code',
    };
  }
};

/**
 * Get available promo codes
 * @returns {Promise<Object>}
 */
export const getAvailablePromoCodes = async () => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.PAYMENTS.PROMO);
    
    return {
      success: true,
      promoCodes: response.data.promoCodes || response.data.data || [],
    };
  } catch (error) {
    console.error('Error fetching promo codes:', error);
    return {
      success: false,
      promoCodes: [],
      error: error.message,
    };
  }
};

/**
 * Request refund for a ride
 * @param {string} rideId - Ride ID
 * @param {string} reason - Refund reason
 * @returns {Promise<Object>}
 */
export const requestRefund = async (rideId, reason) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.PAYMENTS.REFUND, {
      rideId,
      reason,
    });
    
    return {
      success: true,
      refund: response.data.refund || response.data.data,
      message: response.data.message || 'Refund request submitted successfully',
    };
  } catch (error) {
    console.error('Error requesting refund:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to submit refund request',
    };
  }
};

export default {
  getWalletBalance,
  getWalletTransactions,
  addMoneyToWallet,
  withdrawFromWallet,
  getPaymentMethods,
  addPaymentMethod,
  deletePaymentMethod,
  setDefaultPaymentMethod,
  processRidePayment,
  getPaymentHistory,
  applyPromoCode,
  getAvailablePromoCodes,
  requestRefund,
};
