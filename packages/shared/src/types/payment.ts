/**
 * Payment Types
 */

export type PaymentMethodType = 'card' | 'bank' | 'paypal' | 'check' | 'cash';
export type StoredPaymentMethodType = 'card' | 'bank_account';

export interface PublicFormConfig {
  id: string;
  name: string;
  description?: string;
  buttonText?: string;
  amounts?: number[];
  allowCustomAmount?: boolean;
  recurring?: boolean;
}

export interface PublicDonationInput {
  amount: number;
  currency: string;
  paymentMethod: PaymentMethodType;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  message?: string;
  recurring?: boolean;
  frequency?: 'monthly' | 'yearly';
}
