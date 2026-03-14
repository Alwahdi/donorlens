'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@dl/ui/components/ui/form';
import { Input } from '@dl/ui/components/ui/input';
import { Textarea } from '@dl/ui/components/ui/textarea';
import { Button } from '@dl/ui/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { useOfflinePaymentMutations } from '@dl/api';

const selfReportSchema = z.object({
  donorName: z.string().min(1, 'Name is required'),
  donorEmail: z.string().email('Valid email required').optional().or(z.literal('')),
  donorPhone: z.string().max(30).optional(),
  paymentMethod: z.enum(['zelle', 'venmo', 'paypal', 'cash', 'check']),
  amount: z.coerce.number().positive('Amount must be positive'),
  transactionRef: z.string().max(255).optional(),
  notes: z.string().max(2000).optional(),
});

type SelfReportValues = z.infer<typeof selfReportSchema>;

interface Props {
  orgSlug: string;
  slug: string;
  preselectedMethod?: string;
  onBack?: () => void;
  className?: string;
}

const METHOD_LABELS: Record<string, string> = {
  zelle: 'Zelle',
  venmo: 'Venmo',
  paypal: 'PayPal',
  cash: 'Cash',
  check: 'Check',
};

export function OfflineSelfReportForm({
  orgSlug,
  slug,
  preselectedMethod,
  onBack,
  className,
}: Props) {
  const [submitted, setSubmitted] = useState(false);
  const { submitOfflineReport } = useOfflinePaymentMutations();

  const form = useForm<SelfReportValues>({
    resolver: zodResolver(selfReportSchema),
    defaultValues: {
      donorName: '',
      donorEmail: '',
      donorPhone: '',
      paymentMethod: (preselectedMethod as any) ?? 'zelle',
      amount: undefined,
      transactionRef: '',
      notes: '',
    },
  });

  const handleSubmit = form.handleSubmit(async (values) => {
    submitOfflineReport.mutate(
      {
        orgSlug,
        slug,
        data: {
          donorName: values.donorName,
          donorEmail: values.donorEmail || undefined,
          donorPhone: values.donorPhone || undefined,
          paymentMethod: values.paymentMethod,
          amountCents: Math.round(values.amount * 100),
          transactionRef: values.transactionRef || undefined,
          notes: values.notes || undefined,
        },
      },
      {
        onSuccess: () => setSubmitted(true),
        onError: () => toast.error('Failed to submit report'),
      }
    );
  });

  if (submitted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center py-8 text-center gap-3"
      >
        <div className="rounded-full bg-emerald-100 dark:bg-emerald-900/30 p-3">
          <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
        </div>
        <h3 className="text-lg font-semibold">Thank you!</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          Your payment report has been submitted. The organization will review and confirm it
          shortly.
        </p>
        {onBack && (
          <Button variant="outline" size="sm" onClick={onBack} className="mt-2">
            Back
          </Button>
        )}
      </motion.div>
    );
  }

  return (
    <div className={className}>
      <div className="flex items-center gap-2 mb-4">
        {onBack && (
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <h3 className="text-sm font-medium">Report Your Payment</h3>
      </div>

      <Form {...form}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <FormField
            control={form.control}
            name="donorName"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Your Name *</FormLabel>
                <FormControl>
                  <Input className="h-8 text-[13px]" placeholder="Jane Smith" {...field} />
                </FormControl>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="donorEmail"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[12px]">Email</FormLabel>
                  <FormControl>
                    <Input
                      className="h-8 text-[13px]"
                      type="email"
                      placeholder="jane@example.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="donorPhone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[12px]">Phone</FormLabel>
                  <FormControl>
                    <Input className="h-8 text-[13px]" placeholder="(555) 123-4567" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="paymentMethod"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[12px]">Payment Method *</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="h-8 text-[13px]">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(METHOD_LABELS).map(([k, v]) => (
                        <SelectItem key={k} value={k}>
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[12px]">Amount (USD) *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      step={0.01}
                      className="h-8 text-[13px]"
                      placeholder="100.00"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="transactionRef"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Transaction Reference</FormLabel>
                <FormControl>
                  <Input
                    className="h-8 text-[13px]"
                    placeholder="Confirmation or transaction ID"
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Notes</FormLabel>
                <FormControl>
                  <Textarea
                    className="min-h-[60px] resize-none text-[13px]"
                    placeholder="Any additional details..."
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <Button type="submit" className="w-full" disabled={submitOfflineReport.isPending}>
            {submitOfflineReport.isPending ? <AgentDots size="sm" /> : null}
            Submit Payment Report
          </Button>
        </form>
      </Form>
    </div>
  );
}
