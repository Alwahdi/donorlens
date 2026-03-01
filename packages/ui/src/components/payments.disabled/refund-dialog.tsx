'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useApiHooks } from '../../providers/api-provider';
import { formatCurrency, type CurrencyCode } from '@dl/shared';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Button,
  Alert,
  AlertDescription,
  Checkbox,
  Label,
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui';
import { CurrencyField } from './currency-field';

interface RefundDialogProps {
  open: boolean;
  onClose: () => void;
  donationId: string;
  donationAmount: number;
  currency?: CurrencyCode;
}

export function RefundDialog({
  open,
  onClose,
  donationId,
  donationAmount,
  currency = 'USD',
}: RefundDialogProps) {
  const [partialRefund, setPartialRefund] = useState(false);
  const [amount, setAmount] = useState<number | ''>('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { payments } = useApiHooks();
  const refundDonation = payments.useRefundDonation();

  const handleRefund = async () => {
    try {
      setError(null);
      await refundDonation.mutateAsync({
        donationId,
        amount: partialRefund && amount ? amount : undefined,
        reason: reason || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process refund');
    }
  };

  const handleClose = () => {
    setPartialRefund(false);
    setAmount('');
    setReason('');
    setError(null);
    onClose();
  };

  const refundAmount = partialRefund && amount ? amount : donationAmount;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Refund Donation</DialogTitle>
        </DialogHeader>
        <div className="py-4">
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <p className="text-sm text-muted-foreground mb-6">
            Process a refund for this donation of{' '}
            <strong>{formatCurrency(donationAmount, currency)}</strong>.
          </p>

          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="partialRefund"
                checked={partialRefund}
                onCheckedChange={(checked) => setPartialRefund(checked === true)}
              />
              <Label htmlFor="partialRefund">Partial refund</Label>
            </div>

            {partialRefund && (
              <div className="space-y-2">
                <Label htmlFor="refundAmount">Refund Amount</Label>
                <CurrencyField
                  id="refundAmount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value ? Number(e.target.value) : '')}
                  min={0.01}
                  max={donationAmount}
                  step={0.01}
                  currency={currency}
                />
                <p className="text-sm text-muted-foreground">
                  Maximum: {formatCurrency(donationAmount, currency)}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="reason">Reason (optional)</Label>
              <Textarea
                id="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                placeholder="Enter reason for refund..."
              />
            </div>

            <Alert className="bg-yellow-500/10 border-yellow-500/20">
              <AlertDescription className="text-yellow-700 dark:text-yellow-400">
                Refunding <strong>{formatCurrency(refundAmount, currency)}</strong>. This action
                cannot be undone.
              </AlertDescription>
            </Alert>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={refundDonation.isPending}>
            Cancel
          </Button>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={0}>
                  <Button
                    variant="destructive"
                    onClick={handleRefund}
                    disabled={
                      refundDonation.isPending ||
                      (partialRefund && (!amount || amount > donationAmount))
                    }
                  >
                    {refundDonation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Process Refund
                  </Button>
                </span>
              </TooltipTrigger>
              {partialRefund && !amount && (
                <TooltipContent>
                  <p>Enter a refund amount</p>
                </TooltipContent>
              )}
              {partialRefund && amount && amount > donationAmount && (
                <TooltipContent>
                  <p>Amount cannot exceed the original donation</p>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
