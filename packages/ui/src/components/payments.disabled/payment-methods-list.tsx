'use client';

import { CreditCard, Landmark, Trash2, Star } from 'lucide-react';
import {
  Card,
  CardContent,
  Button,
  Skeleton,
  Badge,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from '../ui';
import { useApiHooks } from '../../providers/api-provider';
import type { StoredPaymentMethodType } from '@dl/shared';

interface PaymentMethodsListProps {
  contactId: string;
}

const methodIcons: Record<StoredPaymentMethodType, React.ReactNode> = {
  card: <CreditCard className="h-5 w-5" />,
  bank_account: <Landmark className="h-5 w-5" />,
  sepa_debit: <Landmark className="h-5 w-5" />,
  us_bank_account: <Landmark className="h-5 w-5" />,
};

export function PaymentMethodsList({ contactId }: PaymentMethodsListProps) {
  const { payments } = useApiHooks();
  const { data, isLoading } = payments.useContactPaymentMethods(contactId);
  const deletePaymentMethod = payments.useDeletePaymentMethod();
  const setDefaultMethod = payments.useSetDefaultPaymentMethod();

  const methods = data?.data ?? [];

  const handleDelete = async (id: string) => {
    try {
      await deletePaymentMethod.mutateAsync(id);
    } catch (error) {
      console.error('Failed to delete payment method:', error);
    }
  };

  const handleSetDefault = async (methodId: string) => {
    try {
      await setDefaultMethod.mutateAsync({ contactId, methodId });
    } catch (error) {
      console.error('Failed to set default payment method:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }

  if (methods.length === 0) {
    return <p className="py-8 text-center text-muted-foreground">No payment methods on file.</p>;
  }

  return (
    <div className="space-y-3">
      {methods.map((method) => (
        <Card key={method.id}>
          <CardContent className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                {methodIcons[method.methodType] || <CreditCard className="h-5 w-5" />}
              </div>
              <div>
                {method.methodType === 'card' ? (
                  <>
                    <p className="font-medium">
                      {method.cardBrand} •••• {method.cardLast4}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Expires {method.cardExpMonth}/{method.cardExpYear}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-medium">
                      {method.bankName || 'Bank Account'} •••• {method.bankLast4}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {method.methodType.replace('_', ' ')}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {method.isDefault && (
                <Badge variant="outline" className="gap-1">
                  <Star className="h-3 w-3" />
                  Default
                </Badge>
              )}
              <TooltipProvider>
                {!method.isDefault && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleSetDefault(method.id)}
                        disabled={setDefaultMethod.isPending}
                      >
                        <Star className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Set as default</TooltipContent>
                  </Tooltip>
                )}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(method.id)}
                      disabled={deletePaymentMethod.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Remove</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
