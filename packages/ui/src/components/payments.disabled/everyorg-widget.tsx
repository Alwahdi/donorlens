'use client';

import { useEffect, useRef } from 'react';

interface EveryOrgWidgetProps {
  /** Every.org nonprofit ID (slug) */
  nonprofitId: string;
  /** Pre-fill amount in dollars (optional) */
  amount?: number;
  /** Pre-fill frequency: 'once' or 'monthly' (optional) */
  frequency?: 'once' | 'monthly';
  /** Whether to show the widget in embedded mode */
  embedded?: boolean;
  /** Callback when donation is complete (widget will redirect, but this fires first) */
  onComplete?: () => void;
  /** Custom CSS class for the container */
  className?: string;
}

interface EveryOrgDonationEvent {
  type: 'donation_complete';
  amount: number;
  currency: string;
  nonprofitId: string;
  donorEmail?: string;
}

/**
 * Every.org Donation Widget
 *
 * Embeds Every.org's donation button/widget for a nonprofit.
 * Uses Every.org's embeddable donation button.
 *
 * @see https://www.every.org/docs/donate-button
 */
export function EveryOrgWidget({
  nonprofitId,
  amount,
  frequency,
  embedded = false,
  onComplete,
  className = '',
}: EveryOrgWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Build the Every.org donation URL
  const donateUrl = buildEveryOrgDonateUrl(nonprofitId, { amount, frequency });

  // Load Every.org script for embedded widget
  useEffect(() => {
    if (!embedded) return;

    // Check if script already exists
    const existingScript = document.querySelector('script[src*="every.org/embed"]');
    if (existingScript) return;

    const script = document.createElement('script');
    script.src = 'https://assets.every.org/embed/donate-button.js';
    script.async = true;
    document.body.appendChild(script);

    return () => {
      // Don't remove script on cleanup - other widgets might use it
    };
  }, [embedded]);

  // For embedded mode, render the Every.org button/widget
  if (embedded) {
    return (
      <div ref={containerRef} className={className}>
        <a
          className="everyorg-donate-btn"
          href={donateUrl}
          data-nonprofit={nonprofitId}
          data-amount={amount}
          data-frequency={frequency === 'monthly' ? 'MONTHLY' : 'ONCE'}
          target="_blank"
          rel="noopener noreferrer"
        >
          Donate via Every.org
        </a>
      </div>
    );
  }

  // For non-embedded mode, render a styled button that opens Every.org
  return (
    <div className={className}>
      <a
        href={donateUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block w-full py-4 px-6 bg-emerald-600 text-white font-medium rounded-lg hover:bg-emerald-700 text-center transition-colors"
        onClick={onComplete}
        aria-label={`Donate ${amount ? formatAmount(amount) : ''} ${frequency === 'monthly' ? 'monthly' : ''} via Every.org (opens in new window)`}
      >
        <span className="flex items-center justify-center gap-2">
          <EveryOrgLogo />
          <span>Donate with Every.org</span>
        </span>
      </a>
      <p className="mt-2 text-center text-xs text-muted-foreground" role="contentinfo">
        <svg
          className="inline h-3 w-3 mr-1"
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
        Tax-deductible donation processed by Every.org
      </p>
    </div>
  );
}

/**
 * Every.org logo SVG component
 */
function EveryOrgLogo() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
    </svg>
  );
}

/**
 * Build the Every.org donation URL with optional parameters
 */
function buildEveryOrgDonateUrl(
  nonprofitId: string,
  options: { amount?: number; frequency?: 'once' | 'monthly' } = {}
): string {
  const baseUrl = `https://www.every.org/${nonprofitId}`;
  const params = new URLSearchParams();

  if (options.amount && options.amount > 0) {
    params.set('amount', options.amount.toString());
  }

  if (options.frequency === 'monthly') {
    params.set('frequency', 'MONTHLY');
  }

  // Add utm tracking
  params.set('utm_source', 'donorlens');
  params.set('utm_medium', 'widget');

  const queryString = params.toString();
  return queryString ? `${baseUrl}/donate?${queryString}` : `${baseUrl}/donate`;
}

/**
 * Hook to handle Every.org postMessage events (for embedded widgets)
 *
 * Use this hook to listen for donation completion events when using embedded mode.
 */
export function useEveryOrgEvents(onDonationComplete?: (data: EveryOrgDonationEvent) => void) {
  useEffect(() => {
    if (!onDonationComplete) return;

    const handleMessage = (event: MessageEvent) => {
      // Verify origin is Every.org
      if (!event.origin.includes('every.org')) return;

      // Check for donation complete event
      if (event.data?.type === 'donation_complete') {
        onDonationComplete(event.data as EveryOrgDonationEvent);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onDonationComplete]);
}

// Helper function to format amount for aria-label
function formatAmount(amount: number): string {
  return `$${amount}`;
}

// Export types
export type { EveryOrgWidgetProps, EveryOrgDonationEvent };
