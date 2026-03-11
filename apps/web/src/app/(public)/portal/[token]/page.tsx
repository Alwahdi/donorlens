'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useDonorPortalQuery, donorPortalApi } from '@dl/api';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Textarea } from '@dl/ui/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Badge } from '@dl/ui/components/ui/badge';
import { formatCurrency, formatDate } from '@/lib/format';

const STATUS_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  active: 'default',
  paused: 'secondary',
  cancelled: 'destructive',
  past_due: 'destructive',
};

export default function DonorPortalPage() {
  const { token } = useParams<{ token: string }>();
  const queryClient = useQueryClient();
  const { data: subscription, isLoading, error } = useDonorPortalQuery(token);

  const [editingAmount, setEditingAmount] = useState(false);
  const [newAmountDollars, setNewAmountDollars] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['donor-portal', token] });

  const handleUpdateAmount = async () => {
    const cents = Math.round(parseFloat(newAmountDollars) * 100);
    if (!cents || cents < 100) {
      toast.error('Please enter an amount of at least $1.00');
      return;
    }
    setActionLoading('amount');
    try {
      await donorPortalApi.updateAmount(token, cents);
      toast.success('Donation amount updated');
      setEditingAmount(false);
      setNewAmountDollars('');
      await invalidate();
    } catch {
      toast.error('Failed to update amount');
    } finally {
      setActionLoading(null);
    }
  };

  const handlePauseResume = async () => {
    const isPaused = subscription?.status === 'paused';
    setActionLoading('pause');
    try {
      if (isPaused) {
        await donorPortalApi.resume(token);
        toast.success('Donation resumed');
      } else {
        await donorPortalApi.pause(token);
        toast.success('Donation paused');
      }
      await invalidate();
    } catch {
      toast.error(isPaused ? 'Failed to resume' : 'Failed to pause');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancel = async () => {
    setActionLoading('cancel');
    try {
      await donorPortalApi.cancel(token, cancelReason || undefined);
      toast.success('Donation cancelled');
      setCancelling(false);
      setCancelReason('');
      await invalidate();
    } catch {
      toast.error('Failed to cancel donation');
    } finally {
      setActionLoading(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30">
        <Card className="w-full max-w-md">
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <p className="text-muted-foreground">Loading your subscription...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !subscription) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30">
        <Card className="w-full max-w-md">
          <CardContent className="py-12 text-center">
            <h2 className="mb-2 text-lg font-semibold">Link expired or invalid</h2>
            <p className="text-sm text-muted-foreground">
              This donor portal link is no longer valid. Please contact the organization for a new
              link.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const displayName =
    subscription.donorName ||
    [subscription.firstName, subscription.lastName].filter(Boolean).join(' ') ||
    subscription.donorEmail ||
    subscription.email ||
    'Donor';

  const isCancelled = subscription.status === 'cancelled';
  const isPaused = subscription.status === 'paused';

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-lg space-y-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Manage Your Donation</h1>
          <p className="mt-1 text-sm text-muted-foreground">Welcome, {displayName}</p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Subscription Overview</CardTitle>
              <Badge variant={STATUS_VARIANTS[subscription.status] ?? 'outline'}>
                {subscription.status}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Amount</p>
                <p className="font-semibold text-lg">
                  {formatCurrency(subscription.amountCents / 100, subscription.currency as any)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Frequency</p>
                <p className="font-medium capitalize">{subscription.frequency}</p>
              </div>
              {subscription.nextBillingDate && (
                <div className="col-span-2">
                  <p className="text-muted-foreground">Next billing date</p>
                  <p className="font-medium">
                    {formatDate(new Date(subscription.nextBillingDate))}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {!isCancelled && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Update Amount</CardTitle>
            </CardHeader>
            <CardContent>
              {editingAmount ? (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                      $
                    </span>
                    <Input
                      type="number"
                      min="1"
                      step="0.01"
                      placeholder="0.00"
                      value={newAmountDollars}
                      onChange={(e) => setNewAmountDollars(e.target.value)}
                      className="pl-7"
                    />
                  </div>
                  <Button
                    size="sm"
                    onClick={handleUpdateAmount}
                    disabled={actionLoading === 'amount'}
                  >
                    {actionLoading === 'amount' ? 'Saving...' : 'Save'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingAmount(false);
                      setNewAmountDollars('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setNewAmountDollars(String(subscription.amountCents / 100));
                    setEditingAmount(true);
                  }}
                >
                  Change amount
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {!isCancelled && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Subscription Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">
                    {isPaused ? 'Resume donations' : 'Pause donations'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {isPaused ? 'Restart your recurring donation' : 'Temporarily stop billing'}
                  </p>
                </div>
                <Button
                  variant={isPaused ? 'default' : 'secondary'}
                  size="sm"
                  onClick={handlePauseResume}
                  disabled={actionLoading === 'pause'}
                >
                  {actionLoading === 'pause' ? '...' : isPaused ? 'Resume' : 'Pause'}
                </Button>
              </div>

              <hr />

              {cancelling ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    We're sorry to see you go. Would you like to share why you're cancelling?
                  </p>
                  <Textarea
                    placeholder="Optional: reason for cancelling"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    rows={3}
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleCancel}
                      disabled={actionLoading === 'cancel'}
                    >
                      {actionLoading === 'cancel' ? 'Cancelling...' : 'Confirm cancellation'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setCancelling(false);
                        setCancelReason('');
                      }}
                    >
                      Go back
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Cancel subscription</p>
                    <p className="text-xs text-muted-foreground">
                      Permanently stop this recurring donation
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setCancelling(true)}>
                    Cancel
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {isCancelled && (
          <Card>
            <CardContent className="py-6 text-center">
              <p className="text-sm text-muted-foreground">
                This subscription has been cancelled. Thank you for your past support.
              </p>
            </CardContent>
          </Card>
        )}

        <p className="text-center text-xs text-muted-foreground">Powered by DonorLens</p>
      </div>
    </div>
  );
}
