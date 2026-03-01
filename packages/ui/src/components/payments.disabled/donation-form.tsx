'use client';

import { useState, useId, useEffect } from 'react';
import {
  formatCurrency,
  type PublicFormConfig,
  type PublicDonationInput,
  type PaymentMethodType,
} from '@dl/shared';
import { EveryOrgWidget } from './everyorg-widget';

interface DonorInfo {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  anonymousByDefault?: boolean;
}

interface FeeCalculationResult {
  originalAmount: number;
  processingFee: number;
  totalAmount: number;
  feePercentage: number;
  feeFixedCents: number;
}

interface DonationFormProps {
  config: PublicFormConfig;
  onSubmit: (
    data: Omit<PublicDonationInput, 'organizationSlug' | 'campaignSlug'> & {
      paymentMethod: PaymentMethodType;
    }
  ) => Promise<void>;
  isLoading?: boolean;
  donor?: DonorInfo | null;
  /** Hide the form header and campaign info (use when embedded in campaign page) */
  compact?: boolean;
  /** Callback when donation amount changes (for impact calculator) */
  onAmountChange?: (amount: number) => void;
  /** Hook to calculate fees with debouncing */
  useCalculateFee: (
    orgSlug: string,
    amount: number,
    coverFees: boolean,
    options?: { debounceMs?: number }
  ) => {
    data: FeeCalculationResult;
    isCalculating: boolean;
  };
  /** Optional analytics tracking callbacks */
  analytics?: {
    trackAmountSelected?: (amount: number, isCustom: boolean) => void;
    trackFeeCoverageToggled?: (coverFees: boolean, feeAmount: number) => void;
    trackPaymentMethodSelected?: (method: PaymentMethodType) => void;
    trackDonationInitiated?: (data: any) => void;
    trackDonationSubmitted?: (data: any) => void;
    trackDonationFailed?: (data: any) => void;
  };
}

const SUGGESTED_AMOUNTS = [25, 50, 100, 250];
const FREQUENCY_OPTIONS = [
  { value: null, label: 'One-time' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'annually', label: 'Yearly' },
];

export function DonationForm({
  config,
  onSubmit,
  isLoading,
  donor,
  compact,
  onAmountChange,
  useCalculateFee,
  analytics,
}: DonationFormProps) {
  const settings = config.settings;

  // Generate unique IDs for accessibility
  const formId = useId();
  const amountGroupId = `${formId}-amount-group`;
  const frequencyGroupId = `${formId}-frequency-group`;
  const paymentMethodGroupId = `${formId}-payment-method-group`;
  const feeCalculationLiveRegionId = `${formId}-fee-live-region`;
  const errorSummaryId = `${formId}-error-summary`;

  // Use campaign donation tiers if available, otherwise fall back to suggested amounts
  const campaignTiers = config.campaign?.donationTiers;
  const amounts =
    campaignTiers && campaignTiers.length > 0
      ? campaignTiers.map((tier) => tier.amount)
      : settings.suggestedAmounts.length > 0
        ? settings.suggestedAmounts
        : SUGGESTED_AMOUNTS;
  const tierLabels =
    campaignTiers && campaignTiers.length > 0
      ? campaignTiers.reduce(
          (acc, tier) => ({ ...acc, [tier.amount]: tier.label }),
          {} as Record<number, string>
        )
      : {};

  const availablePaymentMethods: PaymentMethodType[] = settings.paymentMethods?.length
    ? settings.paymentMethods
    : ['stripe'];
  const hasMultiplePaymentMethods = availablePaymentMethods.length > 1;
  const hasEveryOrg = availablePaymentMethods.includes('everyorg') && settings.everyorgNonprofitId;
  const hasStripe = availablePaymentMethods.includes('stripe');

  const [selectedAmount, setSelectedAmount] = useState<number | 'custom'>(
    settings.defaultAmount || amounts[1]
  );
  const [customAmount, setCustomAmount] = useState<string>('');
  const [coverFees, setCoverFees] = useState(settings.defaultCoverFees);
  const [frequency, setFrequency] = useState<'monthly' | 'weekly' | 'annually' | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>(
    hasStripe ? 'stripe' : availablePaymentMethods[0] || 'stripe'
  );

  const [firstName, setFirstName] = useState(donor?.firstName || '');
  const [lastName, setLastName] = useState(donor?.lastName || '');
  const [email, setEmail] = useState(donor?.email || '');
  const [phone, setPhone] = useState(donor?.phone || '');
  const [anonymous, setAnonymous] = useState(donor?.anonymousByDefault || false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const donationAmount =
    selectedAmount === 'custom' ? parseFloat(customAmount) || 0 : selectedAmount;

  const { data: feeCalculation, isCalculating: isFeeCalculating } = useCalculateFee(
    config.organization.slug,
    donationAmount,
    coverFees,
    { debounceMs: 300 }
  );

  // Track amount selection and notify parent
  useEffect(() => {
    if (donationAmount > 0) {
      analytics?.trackAmountSelected?.(donationAmount, selectedAmount === 'custom');
      onAmountChange?.(donationAmount);
    }
  }, [donationAmount, selectedAmount, onAmountChange, analytics]);

  // Track fee coverage toggle
  useEffect(() => {
    analytics?.trackFeeCoverageToggled?.(coverFees, feeCalculation.processingFee);
  }, [coverFees, feeCalculation.processingFee, analytics]);

  // Track payment method selection
  useEffect(() => {
    analytics?.trackPaymentMethodSelected?.(paymentMethod);
  }, [paymentMethod, analytics]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (donationAmount <= 0) newErrors.amount = 'Please enter a valid amount';
    if (!firstName.trim()) newErrors.firstName = 'First name is required';
    if (!lastName.trim()) newErrors.lastName = 'Last name is required';
    if (!email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Please enter a valid email';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      // Track validation failure
      analytics?.trackDonationFailed?.({
        errorType: 'validation',
        amount: donationAmount,
      });
      return;
    }

    // Track donation initiation
    analytics?.trackDonationInitiated?.({
      amount: donationAmount,
      currency: 'USD',
      isRecurring: frequency !== null,
      frequency: frequency || undefined,
      coversFees: coverFees,
      paymentMethod,
    });

    try {
      await onSubmit({
        amount: donationAmount,
        currency: 'USD',
        coverFees,
        frequency,
        donor: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
        },
        anonymous,
        paymentMethod,
      });

      // Track successful submission (before redirect to payment)
      analytics?.trackDonationSubmitted?.({
        amount: donationAmount,
        currency: 'USD',
        isRecurring: frequency !== null,
        frequency: frequency || undefined,
      });
    } catch (err) {
      // Track submission failure
      analytics?.trackDonationFailed?.({
        errorType: err instanceof Error && err.message.includes('network') ? 'network' : 'payment',
        amount: donationAmount,
      });
      throw err; // Re-throw to be handled by parent component
    }
  };

  const handleCustomAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    // Allow digits and a single decimal point
    if (val === '' || /^\d*\.?\d{0,2}$/.test(val)) {
      setCustomAmount(val);
    }
  };

  return (
    <div>
      {!compact && (
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-foreground mb-2">
            {settings.formTitle || 'Make a Donation'}
          </h1>
          {settings.formDescription && (
            <p className="text-muted-foreground">{settings.formDescription}</p>
          )}
          {config.campaign && (
            <div
              className="mt-4 p-4 bg-primary/10 rounded-lg"
              role="region"
              aria-label="Campaign progress"
            >
              <p className="font-medium text-primary">{config.campaign.name}</p>
              {config.campaign.goalAmount && config.campaign.totalRaised !== undefined && (
                <div className="mt-2">
                  <div className="flex justify-between text-sm text-primary/80 mb-1">
                    <span>{formatCurrency(config.campaign.totalRaised)} raised</span>
                    <span>{formatCurrency(config.campaign.goalAmount)} goal</span>
                  </div>
                  <div
                    className="w-full bg-primary/20 rounded-full h-2"
                    role="progressbar"
                    aria-valuenow={config.campaign.totalRaised}
                    aria-valuemin={0}
                    aria-valuemax={config.campaign.goalAmount}
                    aria-label={`Campaign progress: ${formatCurrency(config.campaign.totalRaised)} of ${formatCurrency(config.campaign.goalAmount)} raised`}
                  >
                    <div
                      className="bg-primary h-2 rounded-full"
                      style={{
                        width: `${Math.min((config.campaign.totalRaised / config.campaign.goalAmount) * 100, 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Error Summary for Screen Readers */}
      {Object.keys(errors).length > 0 && (
        <div
          id={errorSummaryId}
          role="alert"
          aria-live="assertive"
          className="mb-6 p-4 bg-destructive/10 border border-destructive/20 rounded-lg"
        >
          <h2 className="text-sm font-semibold text-destructive mb-2">
            Please correct the following errors:
          </h2>
          <ul className="list-disc list-inside text-sm text-destructive space-y-1">
            {Object.entries(errors).map(([field, message]) => (
              <li key={field}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Live region for fee calculation announcements */}
      <div
        id={feeCalculationLiveRegionId}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {isFeeCalculating && 'Calculating processing fees...'}
        {!isFeeCalculating &&
          coverFees &&
          donationAmount > 0 &&
          `Processing fee calculated: ${formatCurrency(feeCalculation.processingFee)}. Total: ${formatCurrency(feeCalculation.totalAmount)}`}
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6"
        aria-describedby={Object.keys(errors).length > 0 ? errorSummaryId : undefined}
      >
        {/* Amount Selection */}
        <fieldset>
          <legend id={amountGroupId} className="block text-sm font-medium text-foreground mb-3">
            Select Amount
          </legend>
          <div
            className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3"
            role="group"
            aria-labelledby={amountGroupId}
          >
            {amounts.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => setSelectedAmount(amount)}
                className={`py-3 px-4 rounded-lg font-medium transition-colors ${
                  selectedAmount === amount
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
                aria-pressed={selectedAmount === amount}
                aria-label={tierLabels[amount] ? `${tierLabels[amount]}: $${amount}` : `$${amount}`}
              >
                <div className="flex flex-col items-center">
                  {tierLabels[amount] && (
                    <span className="text-xs opacity-80 mb-0.5" aria-hidden="true">
                      {tierLabels[amount]}
                    </span>
                  )}
                  <span className={tierLabels[amount] ? 'text-lg' : 'text-lg'} aria-hidden="true">
                    ${amount}
                  </span>
                </div>
              </button>
            ))}
          </div>
          {settings.allowCustomAmount && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedAmount('custom')}
                className={`py-3 px-4 rounded-lg font-medium transition-colors ${
                  selectedAmount === 'custom'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
                aria-pressed={selectedAmount === 'custom'}
                aria-label="Enter custom amount"
              >
                Custom
              </button>
              {selectedAmount === 'custom' && (
                <div className="relative flex-1">
                  <label htmlFor={`${formId}-custom-amount`} className="sr-only">
                    Custom donation amount in dollars
                  </label>
                  <span
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  >
                    $
                  </span>
                  <input
                    id={`${formId}-custom-amount`}
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    value={customAmount}
                    onChange={handleCustomAmountChange}
                    className="w-full pl-7 pr-4 py-3 rounded-lg border border-input bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-primary"
                    placeholder="Enter amount"
                    aria-invalid={!!errors.amount}
                    aria-describedby={errors.amount ? `${formId}-amount-error` : undefined}
                    autoFocus
                  />
                </div>
              )}
            </div>
          )}
          {errors.amount && (
            <p id={`${formId}-amount-error`} className="mt-1 text-sm text-destructive" role="alert">
              {errors.amount}
            </p>
          )}
        </fieldset>

        {/* Recurring */}
        {settings.allowRecurring && (
          <fieldset>
            <legend
              id={frequencyGroupId}
              className="block text-sm font-medium text-foreground mb-3"
            >
              Donation Frequency
            </legend>
            <div className="flex gap-3" role="group" aria-labelledby={frequencyGroupId}>
              {FREQUENCY_OPTIONS.map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setFrequency(option.value as any)}
                  className={`flex-1 py-3 px-4 rounded-lg font-medium transition-colors ${
                    frequency === option.value
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                  aria-pressed={frequency === option.value}
                  aria-label={`${option.label} donation`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {/* Fee Coverage */}
        {settings.allowFeeCoverage && donationAmount > 0 && (
          <div
            className="p-4 bg-muted/50 rounded-lg"
            role="region"
            aria-label="Processing fee coverage option"
          >
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                id={`${formId}-cover-fees`}
                type="checkbox"
                checked={coverFees}
                onChange={(e) => setCoverFees(e.target.checked)}
                className="mt-1 h-4 w-4 text-primary rounded border-input focus:ring-primary"
                aria-describedby={`${formId}-fee-description`}
              />
              <div className="flex-1">
                <span className="font-medium text-foreground">Cover processing fees</span>
                <p id={`${formId}-fee-description`} className="text-sm text-muted-foreground">
                  {isFeeCalculating ? (
                    <span className="animate-pulse">Calculating...</span>
                  ) : (
                    <>
                      Add {formatCurrency(feeCalculation.processingFee)} to help cover transaction
                      costs
                    </>
                  )}
                </p>
              </div>
            </label>
            {coverFees && feeCalculation.processingFee > 0 && (
              <div
                className="mt-3 pt-3 border-t border-border text-sm"
                role="region"
                aria-label="Donation breakdown"
              >
                <div className="flex justify-between text-muted-foreground">
                  <span>Donation:</span>
                  <span className={isFeeCalculating ? 'animate-pulse' : ''}>
                    {formatCurrency(feeCalculation.originalAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Processing fee:</span>
                  <span className={isFeeCalculating ? 'animate-pulse' : ''}>
                    {formatCurrency(feeCalculation.processingFee)}
                  </span>
                </div>
                <div className="flex justify-between font-medium text-foreground mt-1">
                  <span>Total:</span>
                  <span className={isFeeCalculating ? 'animate-pulse' : ''} aria-live="polite">
                    {formatCurrency(feeCalculation.totalAmount)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Contact Info */}
        <fieldset className="space-y-4">
          <legend className="font-medium text-foreground mb-4">Your Information</legend>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={`${formId}-first-name`}
                className="block text-sm font-medium text-foreground mb-1"
              >
                First Name <span aria-label="required">*</span>
              </label>
              <input
                id={`${formId}-first-name`}
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-input bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-primary"
                aria-required="true"
                aria-invalid={!!errors.firstName}
                aria-describedby={errors.firstName ? `${formId}-first-name-error` : undefined}
                autoComplete="given-name"
              />
              {errors.firstName && (
                <p
                  id={`${formId}-first-name-error`}
                  className="mt-1 text-sm text-destructive"
                  role="alert"
                >
                  {errors.firstName}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor={`${formId}-last-name`}
                className="block text-sm font-medium text-foreground mb-1"
              >
                Last Name <span aria-label="required">*</span>
              </label>
              <input
                id={`${formId}-last-name`}
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-input bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-primary"
                aria-required="true"
                aria-invalid={!!errors.lastName}
                aria-describedby={errors.lastName ? `${formId}-last-name-error` : undefined}
                autoComplete="family-name"
              />
              {errors.lastName && (
                <p
                  id={`${formId}-last-name-error`}
                  className="mt-1 text-sm text-destructive"
                  role="alert"
                >
                  {errors.lastName}
                </p>
              )}
            </div>
          </div>
          <div>
            <label
              htmlFor={`${formId}-email`}
              className="block text-sm font-medium text-foreground mb-1"
            >
              Email <span aria-label="required">*</span>
            </label>
            <input
              id={`${formId}-email`}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-input bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-primary"
              aria-required="true"
              aria-invalid={!!errors.email}
              aria-describedby={
                errors.email ? `${formId}-email-error` : `${formId}-email-description`
              }
              autoComplete="email"
            />
            <p id={`${formId}-email-description`} className="sr-only">
              We'll send your receipt and donation updates to this email
            </p>
            {errors.email && (
              <p
                id={`${formId}-email-error`}
                className="mt-1 text-sm text-destructive"
                role="alert"
              >
                {errors.email}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor={`${formId}-phone`}
              className="block text-sm font-medium text-foreground mb-1"
            >
              Phone <span className="text-muted-foreground">(optional)</span>
            </label>
            <input
              id={`${formId}-phone`}
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-input bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-primary"
              autoComplete="tel"
              aria-describedby={`${formId}-phone-description`}
            />
            <p id={`${formId}-phone-description`} className="sr-only">
              Optional: Provide a phone number for donation-related communications
            </p>
          </div>
          <label htmlFor={`${formId}-anonymous`} className="flex items-center gap-3 cursor-pointer">
            <input
              id={`${formId}-anonymous`}
              type="checkbox"
              checked={anonymous}
              onChange={(e) => setAnonymous(e.target.checked)}
              className="h-4 w-4 text-primary rounded border-input focus:ring-primary"
              aria-describedby={`${formId}-anonymous-description`}
            />
            <span className="text-sm text-muted-foreground">Make my donation anonymous</span>
          </label>
          <p id={`${formId}-anonymous-description`} className="sr-only">
            If checked, your name will not be publicly displayed with this donation
          </p>
        </fieldset>

        {/* Payment Method Selection */}
        {hasMultiplePaymentMethods && (
          <fieldset>
            <legend
              id={paymentMethodGroupId}
              className="block text-sm font-medium text-foreground mb-3"
            >
              Payment Method
            </legend>
            <div
              className="grid grid-cols-2 gap-3"
              role="group"
              aria-labelledby={paymentMethodGroupId}
            >
              {hasStripe && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('stripe')}
                  className={`py-3 px-4 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
                    paymentMethod === 'stripe'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                  aria-pressed={paymentMethod === 'stripe'}
                  aria-label="Pay with credit or debit card via Stripe"
                >
                  Card
                </button>
              )}
              {hasEveryOrg && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('everyorg')}
                  className={`py-3 px-4 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
                    paymentMethod === 'everyorg'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                  aria-pressed={paymentMethod === 'everyorg'}
                  aria-label="Donate via Every.org platform"
                >
                  Every.org
                </button>
              )}
            </div>
          </fieldset>
        )}

        {/* Submit - Stripe */}
        {paymentMethod === 'stripe' && (
          <>
            <button
              type="submit"
              disabled={isLoading || donationAmount <= 0 || isFeeCalculating}
              className="w-full py-4 px-6 bg-primary text-primary-foreground font-medium rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
              aria-label={
                isLoading
                  ? 'Processing donation...'
                  : isFeeCalculating
                    ? 'Calculating total...'
                    : `Donate ${formatCurrency(feeCalculation.totalAmount)}${frequency ? ` per ${frequency === 'monthly' ? 'month' : 'year'}` : ''}`
              }
              aria-disabled={isLoading || donationAmount <= 0 || isFeeCalculating}
            >
              {isLoading ? (
                <>
                  <svg
                    className="animate-spin h-5 w-5"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>Processing...</span>
                </>
              ) : isFeeCalculating ? (
                'Calculating...'
              ) : (
                <>
                  Donate {formatCurrency(feeCalculation.totalAmount)}
                  {frequency && ` / ${frequency === 'monthly' ? 'month' : 'year'}`}
                </>
              )}
            </button>
            <p className="text-center text-sm text-muted-foreground" role="contentinfo">
              <svg
                className="inline h-4 w-4 mr-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
              Secure payment powered by Stripe. Your information is encrypted and secure.
            </p>
          </>
        )}

        {/* Submit - Every.org */}
        {paymentMethod === 'everyorg' && hasEveryOrg && settings.everyorgNonprofitId && (
          <EveryOrgWidget
            nonprofitId={settings.everyorgNonprofitId}
            amount={donationAmount > 0 ? donationAmount : undefined}
            frequency={frequency === 'monthly' ? 'monthly' : 'once'}
          />
        )}
      </form>
    </div>
  );
}

// Export types
export type { DonationFormProps, DonorInfo, FeeCalculationResult };
