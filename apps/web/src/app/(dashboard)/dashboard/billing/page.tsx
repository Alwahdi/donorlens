'use client';

import { motion } from 'framer-motion';
import {
  CreditCard,
  Building2,
  CheckCircle2,
  Clock,
  Zap,
  Shield,
  ArrowRight,
  ExternalLink,
  AlertCircle,
  Loader2,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useConnectAccountQuery, useSubscriptionQuery, usePaymentMutations } from '@dl/api';
import { formatDate } from '@/lib/format';

// Plans are defined client-side for MVP. Move to /api/billing/plans when dynamic pricing is needed.
const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    description: 'Get started with essential tools',
    features: ['Up to 100 donors', '2 campaigns', 'Basic reports', 'Email support'],
    highlighted: false,
  },
  {
    id: 'starter',
    name: 'Starter',
    price: 49,
    description: 'For growing nonprofits',
    features: [
      'Up to 1,000 donors',
      '10 campaigns',
      'Advanced analytics',
      'Priority support',
      'Event ticketing',
      'API access',
    ],
    highlighted: true,
  },
  {
    id: 'growth',
    name: 'Growth',
    price: 149,
    description: 'Scale your fundraising',
    features: [
      'Unlimited donors',
      'Unlimited campaigns',
      'Custom reports',
      'Dedicated support',
      'White-label receipts',
      'Zapier integration',
    ],
    highlighted: false,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 499,
    description: 'Full-featured for large organizations',
    features: [
      'Everything in Growth',
      'Custom contract',
      'SLA guarantee',
      'Custom integrations',
      'Data export',
      'Onboarding specialist',
    ],
    highlighted: false,
  },
];

export default function BillingPage() {
  const { data: connectAccount, isLoading: connectLoading } = useConnectAccountQuery();
  const { data: subscription, isLoading: subLoading } = useSubscriptionQuery();
  const { startConnectOnboarding, startSubscriptionCheckout, openBillingPortal } =
    usePaymentMutations();

  const currentPlan = subscription?.plan ?? 'free';

  function handleConnectOnboarding() {
    const origin = window.location.origin;
    startConnectOnboarding.mutate(
      {
        returnUrl: `${origin}/dashboard/billing?connected=true`,
        refreshUrl: `${origin}/dashboard/billing?refresh=true`,
      },
      {
        onError: (err) => toast.error(err.message || 'Failed to start Stripe onboarding'),
      }
    );
  }

  function handleUpgrade(plan: 'starter' | 'growth' | 'enterprise') {
    const origin = window.location.origin;
    startSubscriptionCheckout.mutate(
      {
        plan,
        successUrl: `${origin}/dashboard/billing?upgraded=true`,
        cancelUrl: `${origin}/dashboard/billing`,
      },
      {
        onError: (err) => toast.error(err.message || 'Failed to start checkout'),
      }
    );
  }

  function handlePortal() {
    openBillingPortal.mutate(window.location.href, {
      onError: (err) => toast.error(err.message || 'Failed to open billing portal'),
    });
  }

  const connectStatus = connectAccount?.chargesEnabled
    ? 'active'
    : connectAccount?.detailsSubmitted
      ? 'pending'
      : connectAccount
        ? 'incomplete'
        : 'not_started';

  return (
    <motion.div
      className="p-6 lg:p-8 space-y-10 max-w-6xl"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants}>
        <h1 className="text-3xl font-bold tracking-tight">Billing & Payments</h1>
        <p className="text-muted-foreground mt-1">
          Manage your subscription and configure payment collection for your organization.
        </p>
      </motion.div>

      {/* Stripe Connect Section */}
      <motion.div variants={itemVariants} className="space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Payment Collection</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Connect your Stripe account to start collecting donations and event ticket payments
          directly to your organization.
        </p>

        <div className="border rounded-xl p-6 bg-card space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full',
                  connectStatus === 'active'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                    : connectStatus === 'pending'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                      : 'bg-muted text-muted-foreground'
                )}
              >
                {connectStatus === 'active' ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : connectStatus === 'pending' ? (
                  <Clock className="h-5 w-5" />
                ) : (
                  <CreditCard className="h-5 w-5" />
                )}
              </div>
              <div>
                <p className="font-medium">
                  {connectStatus === 'active'
                    ? 'Payments Active'
                    : connectStatus === 'pending'
                      ? 'Verification In Progress'
                      : connectStatus === 'incomplete'
                        ? 'Setup Incomplete'
                        : 'Not Connected'}
                </p>
                <p className="text-sm text-muted-foreground">
                  {connectStatus === 'active'
                    ? `Account: ${connectAccount?.stripeAccountId}`
                    : connectStatus === 'pending'
                      ? 'Stripe is verifying your details'
                      : connectStatus === 'incomplete'
                        ? 'Complete your Stripe account setup'
                        : 'Connect Stripe to collect payments'}
                </p>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              {connectStatus === 'active' ? (
                <Badge variant="default" className="bg-emerald-500 hover:bg-emerald-600">
                  Active
                </Badge>
              ) : connectStatus === 'pending' ? (
                <Badge variant="secondary">Pending Review</Badge>
              ) : (
                <Button
                  onClick={handleConnectOnboarding}
                  disabled={startConnectOnboarding.isPending || connectLoading}
                  size="sm"
                >
                  {startConnectOnboarding.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Redirecting...
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-4 w-4 mr-2" />
                      {connectStatus === 'incomplete' ? 'Continue Setup' : 'Connect Stripe'}
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          {connectStatus === 'active' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t">
              {[
                { label: 'Charges', enabled: connectAccount?.chargesEnabled },
                { label: 'Payouts', enabled: connectAccount?.payoutsEnabled },
                { label: 'Details', enabled: connectAccount?.detailsSubmitted },
                { label: 'Onboarding', enabled: connectAccount?.onboardingComplete },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-sm">
                  <CheckCircle2
                    className={cn(
                      'h-4 w-4',
                      item.enabled ? 'text-emerald-500' : 'text-muted-foreground'
                    )}
                  />
                  <span className={item.enabled ? 'text-foreground' : 'text-muted-foreground'}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          )}

          {connectStatus !== 'active' && (
            <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/10 text-amber-800 dark:text-amber-400 rounded-lg text-sm">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>
                You need to connect Stripe before you can collect donations or sell event tickets.
                Platform fee: <strong>2.9%</strong> per transaction.
              </span>
            </div>
          )}
        </div>
      </motion.div>

      {/* Subscription Plans */}
      <motion.div variants={itemVariants} className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">DonorLens Plan</h2>
          </div>
          {subscription && currentPlan !== 'free' && (
            <Button
              variant="outline"
              size="sm"
              onClick={handlePortal}
              disabled={openBillingPortal.isPending}
            >
              {openBillingPortal.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Manage Billing
            </Button>
          )}
        </div>

        {!subLoading && subscription && (
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            <span>
              Current plan: <strong className="text-foreground capitalize">{currentPlan}</strong>
            </span>
            {subscription.currentPeriodEnd && (
              <span>
                Renews:{' '}
                <strong className="text-foreground">
                  {formatDate(subscription.currentPeriodEnd)}
                </strong>
              </span>
            )}
            <span>
              Status:{' '}
              <strong
                className={cn(
                  'capitalize',
                  subscription.status === 'active'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-foreground'
                )}
              >
                {subscription.status}
              </strong>
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {PLANS.map((plan) => {
            const isCurrent = currentPlan === plan.id;
            return (
              <div
                key={plan.id}
                className={cn(
                  'relative border rounded-xl p-5 flex flex-col gap-4 transition-shadow',
                  plan.highlighted ? 'border-primary shadow-md bg-primary/5' : 'bg-card',
                  isCurrent && 'ring-2 ring-primary'
                )}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="gap-1 bg-primary text-primary-foreground">
                      <Star className="h-3 w-3" /> Most Popular
                    </Badge>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold">{plan.name}</h3>
                    {isCurrent && (
                      <Badge variant="outline" className="text-xs">
                        Current
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold">${plan.price}</span>
                    {plan.price > 0 && <span className="text-muted-foreground text-sm">/mo</span>}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{plan.description}</p>
                </div>

                <ul className="space-y-1.5 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>

                {!isCurrent && plan.id !== 'free' && (
                  <Button
                    size="sm"
                    variant={plan.highlighted ? 'default' : 'outline'}
                    className="w-full"
                    onClick={() => handleUpgrade(plan.id as 'starter' | 'growth' | 'enterprise')}
                    disabled={startSubscriptionCheckout.isPending}
                  >
                    {startSubscriptionCheckout.isPending &&
                    startSubscriptionCheckout.variables?.plan === plan.id ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : null}
                    Upgrade <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                )}
                {isCurrent && (
                  <Button size="sm" variant="outline" className="w-full" disabled>
                    <CheckCircle2 className="h-4 w-4 mr-2 text-emerald-500" /> Active Plan
                  </Button>
                )}
                {!isCurrent && plan.id === 'free' && (
                  <Button size="sm" variant="ghost" className="w-full" disabled>
                    Downgrade
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </motion.div>

      {/* Security Notice */}
      <motion.div variants={itemVariants}>
        <div className="flex items-start gap-3 p-4 rounded-xl border bg-card text-sm text-muted-foreground">
          <Shield className="h-4 w-4 mt-0.5 text-primary shrink-0" />
          <span>
            Payments are processed securely by <strong className="text-foreground">Stripe</strong>.
            DonorLens never stores your card details. All connected accounts are subject to Stripe's
            Terms of Service.
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}
