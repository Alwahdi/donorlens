'use client';

import { useState, useCallback, useMemo } from 'react';
import { CreditCard, Plus, Trash2, Star, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@dl/ui/components/ui/alert-dialog';
import { cn } from '@dl/ui/lib/utils';
import { toast } from 'sonner';
import { usePaymentMutations, useSavedPaymentMethodsQuery } from '@dl/api';
import type { SavedPaymentMethod } from '@dl/api';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js';

const STRIPE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = STRIPE_KEY ? loadStripe(STRIPE_KEY) : null;

const BRAND_LABELS: Record<string, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'Amex',
  discover: 'Discover',
  diners: 'Diners',
  jcb: 'JCB',
  unionpay: 'UnionPay',
};

interface Props {
  contactId: string;
  contactEmail: string;
  contactName?: string;
}

export function SavedPaymentMethods({ contactId, contactEmail, contactName }: Props) {
  const { data: methods = [], isLoading } = useSavedPaymentMethodsQuery(contactId);
  const [showAddCard, setShowAddCard] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SavedPaymentMethod | null>(null);
  const {
    createSetupIntent,
    savePaymentMethod,
    deleteSavedPaymentMethod,
    setDefaultPaymentMethod,
  } = usePaymentMutations();

  const handleAddCard = useCallback(async () => {
    try {
      const result = await createSetupIntent.mutateAsync({
        contactId,
        contactEmail,
        contactName,
      });
      setShowAddCard(true);
      return result;
    } catch (err: any) {
      const msg = err?.message || 'Failed to set up payment method';
      toast.error(
        msg.includes('not set up')
          ? 'Complete Stripe Connect setup in Settings → Payments first'
          : msg
      );
    }
  }, [contactId, contactEmail, contactName, createSetupIntent]);

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      await deleteSavedPaymentMethod.mutateAsync(deleteTarget.id);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete payment method');
    }
    setDeleteTarget(null);
  }, [deleteTarget, deleteSavedPaymentMethod]);

  const handleSetDefault = useCallback(
    async (method: SavedPaymentMethod) => {
      await setDefaultPaymentMethod.mutateAsync({ id: method.id, contactId });
    },
    [contactId, setDefaultPaymentMethod]
  );

  return (
    <>
      <Card className="border-border/60">
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-[13px] font-semibold flex items-center gap-1.5">
            <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
            Saved Cards
          </CardTitle>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-[11px]"
            onClick={handleAddCard}
            disabled={createSetupIntent.isPending}
          >
            {createSetupIntent.isPending ? (
              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
            ) : (
              <Plus className="mr-1 h-3 w-3" />
            )}
            Add Card
          </Button>
        </CardHeader>
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-12 rounded-lg agent-shimmer" />
              ))}
            </div>
          ) : methods.length === 0 ? (
            <p className="text-[12px] text-muted-foreground text-center py-4">No saved cards</p>
          ) : (
            <div className="space-y-2">
              {methods.map((method) => (
                <div
                  key={method.id}
                  className={cn(
                    'flex items-center justify-between rounded-lg border px-3 py-2.5',
                    method.isDefault ? 'border-primary/30 bg-primary/[0.03]' : 'border-border/50'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted/50 shrink-0">
                      <CreditCard className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[12px] font-medium">
                          {BRAND_LABELS[method.brand ?? ''] ?? method.brand ?? 'Card'}
                        </span>
                        <span className="text-[12px] font-mono text-muted-foreground">
                          •••• {method.last4}
                        </span>
                        {method.isDefault && (
                          <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold text-primary uppercase tracking-wide">
                            Default
                          </span>
                        )}
                      </div>
                      {method.expMonth && method.expYear && (
                        <p className="text-[10px] text-muted-foreground">
                          Expires {String(method.expMonth).padStart(2, '0')}/{method.expYear}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!method.isDefault && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0"
                        title="Set as default"
                        onClick={() => handleSetDefault(method)}
                        disabled={setDefaultPaymentMethod.isPending}
                      >
                        <Star className="h-3 w-3" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                      title="Remove card"
                      onClick={() => setDeleteTarget(method)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Card via Stripe SetupIntent */}
      {showAddCard && createSetupIntent.data && (
        <AddCardDialog
          clientSecret={createSetupIntent.data.clientSecret}
          stripeAccountId={createSetupIntent.data.stripeAccountId}
          contactId={contactId}
          onClose={() => setShowAddCard(false)}
          onSaved={savePaymentMethod.mutateAsync}
        />
      )}

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove card</AlertDialogTitle>
            <AlertDialogDescription>
              Remove {BRAND_LABELS[deleteTarget?.brand ?? ''] ?? 'card'} ending in{' '}
              {deleteTarget?.last4}? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteSavedPaymentMethod.isPending ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : null}
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ── Add Card Dialog (Stripe Elements) ──────────────────────────────────────

function AddCardDialog({
  clientSecret,
  stripeAccountId,
  contactId,
  onClose,
  onSaved,
}: {
  clientSecret: string;
  stripeAccountId: string;
  contactId: string;
  onClose: () => void;
  onSaved: (data: { contactId: string; stripePaymentMethodId: string }) => Promise<any>;
}) {
  const connectedStripe = useMemo(
    () =>
      STRIPE_KEY
        ? loadStripe(STRIPE_KEY, {
            stripeAccount: stripeAccountId,
          })
        : null,
    [stripeAccountId]
  );

  return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>Add a card</AlertDialogTitle>
          <AlertDialogDescription>
            Card details are securely handled by Stripe.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Elements
          stripe={connectedStripe}
          options={{
            clientSecret,
            appearance: {
              theme: 'stripe',
              variables: {
                colorPrimary: '#7c3aed',
                borderRadius: '8px',
              },
            },
          }}
        >
          <SetupForm contactId={contactId} onClose={onClose} onSaved={onSaved} />
        </Elements>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function SetupForm({
  contactId,
  onClose,
  onSaved,
}: {
  contactId: string;
  onClose: () => void;
  onSaved: (data: { contactId: string; stripePaymentMethodId: string }) => Promise<any>;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setSubmitting(true);
    setError(null);

    const { error: stripeError, setupIntent } = await stripe.confirmSetup({
      elements,
      redirect: 'if_required',
    });

    if (stripeError) {
      setError(stripeError.message ?? 'Failed to save card');
      setSubmitting(false);
      return;
    }

    if (setupIntent?.payment_method) {
      await onSaved({
        contactId,
        stripePaymentMethodId: setupIntent.payment_method as string,
      });
    }

    setSubmitting(false);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      {error && <p className="text-[12px] text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!stripe || submitting}>
          {submitting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
          Save Card
        </Button>
      </div>
    </form>
  );
}
