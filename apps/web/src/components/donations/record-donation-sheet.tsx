'use client';

import { useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@dl/ui/components/ui/dialog';
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@dl/ui/components/ui/form';
import { Input } from '@dl/ui/components/ui/input';
import { DatePicker } from '@dl/ui/components/ui/date-picker';
import { Textarea } from '@dl/ui/components/ui/textarea';
import { Button } from '@dl/ui/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@dl/ui/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@dl/ui/components/ui/command';
import { Switch } from '@dl/ui/components/ui/switch';
import { Label } from '@dl/ui/components/ui/label';
import { toast } from 'sonner';
import { Check, ChevronsUpDown, UserPlus, RefreshCw } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { useDonorListQuery, useDonorMutations, useCampaignListQuery } from '@dl/api';
import type { Donor } from '@dl/api';
import { useDonations } from '@/hooks/use-donations';

// ─── Schema ───────────────────────────────────────────────────────────────────

const FREQUENCY_OPTIONS = [
  { label: 'Monthly', value: 'monthly' as const },
  { label: 'Quarterly', value: 'quarterly' as const },
  { label: 'Annually', value: 'annually' as const },
] as const;

const recordDonationSchema = z
  .object({
    donorName: z.string().min(1, 'Donor name is required'),
    amount: z.coerce
      .number({ invalid_type_error: 'Enter a valid amount' })
      .positive('Amount must be positive'),
    date: z.string().min(1, 'Date is required'),
    campaign: z.string().optional(),
    paymentMethod: z.enum(['card', 'bank', 'cash', 'check', 'zelle', 'venmo', 'paypal', 'ach'], {
      required_error: 'Payment method is required',
    }),
    transactionRef: z.string().max(255).optional(),
    checkNumber: z.string().max(100).optional(),
    cardLast4: z.string().max(4).optional(),
    cardBrand: z.string().optional(),
    cardholderName: z.string().optional(),
    notes: z.string().optional(),
    isRecurring: z.boolean().optional(),
    recurringFrequency: z.enum(['monthly', 'quarterly', 'annually']).optional(),
  })
  .refine((data) => !data.isRecurring || !!data.recurringFrequency, {
    message: 'Recurring frequency is required for recurring donations',
    path: ['recurringFrequency'],
  });

type RecordDonationValues = z.infer<typeof recordDonationSchema>;

// ─── Component ────────────────────────────────────────────────────────────────

interface RecordDonationSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (values: RecordDonationValues) => void;
  defaultCampaignId?: string;
}

function getDonorDisplayName(d: Donor) {
  return [d.firstName, d.lastName].filter(Boolean).join(' ') || 'Unnamed';
}

export function RecordDonationSheet({
  open,
  onClose,
  onSuccess,
  defaultCampaignId,
}: RecordDonationSheetProps) {
  const { createDonation } = useDonations();
  const queryClient = useQueryClient();
  const today = new Date().toISOString().split('T')[0]!;

  const [donorPopoverOpen, setDonorPopoverOpen] = useState(false);
  const [donorSearch, setDonorSearch] = useState('');
  const [creatingNewDonor, setCreatingNewDonor] = useState(false);
  const [newDonorFirstName, setNewDonorFirstName] = useState('');
  const [newDonorLastName, setNewDonorLastName] = useState('');
  const [newDonorEmail, setNewDonorEmail] = useState('');

  const { data: donors = [], isLoading: donorsLoading } = useDonorListQuery({ limit: 100 });
  const { data: campaigns = [] } = useCampaignListQuery({ status: 'active', limit: 100 });
  const { create: createDonorMutation } = useDonorMutations();

  const filteredDonors = useMemo(() => {
    if (!donorSearch.trim()) return donors;
    const q = donorSearch.toLowerCase();
    return donors.filter((d) => {
      const name = getDonorDisplayName(d).toLowerCase();
      const email = (d.email || '').toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [donors, donorSearch]);

  const form = useForm<RecordDonationValues>({
    resolver: zodResolver(recordDonationSchema),
    defaultValues: {
      donorName: '',
      amount: undefined,
      date: today,
      campaign: defaultCampaignId || '',
      paymentMethod: undefined,
      notes: '',
    },
  });

  const { isSubmitting } = form.formState;

  const selectDonor = (donor: Donor) => {
    form.setValue('donorName', getDonorDisplayName(donor), { shouldValidate: true });
    setDonorPopoverOpen(false);
    setDonorSearch('');
  };

  const handleCreateNewDonor = async () => {
    if (!newDonorFirstName.trim() && !newDonorLastName.trim()) {
      toast.error('Please enter at least a first or last name');
      return;
    }
    try {
      const created = await createDonorMutation.mutateAsync({
        firstName: newDonorFirstName.trim(),
        lastName: newDonorLastName.trim(),
        email: newDonorEmail.trim() || undefined,
        donorStatus: 'active',
      });
      const name = [newDonorFirstName.trim(), newDonorLastName.trim()].filter(Boolean).join(' ');
      form.setValue('donorName', name, { shouldValidate: true });
      setCreatingNewDonor(false);
      setNewDonorFirstName('');
      setNewDonorLastName('');
      setNewDonorEmail('');
      setDonorPopoverOpen(false);
      setDonorSearch('');
      queryClient.invalidateQueries({ queryKey: ['donors'] });
      toast.success(`Donor "${name}" created`);
    } catch {
      toast.error('Failed to create donor');
    }
  };

  const resetDonorPicker = () => {
    setCreatingNewDonor(false);
    setNewDonorFirstName('');
    setNewDonorLastName('');
    setNewDonorEmail('');
    setDonorSearch('');
  };

  const isRecurring = form.watch('isRecurring');
  const selectedPaymentMethod = form.watch('paymentMethod');
  const showTransactionRef = ['zelle', 'venmo', 'paypal'].includes(selectedPaymentMethod ?? '');
  const showCheckNumber = selectedPaymentMethod === 'check';
  const showCardFields = selectedPaymentMethod === 'card';

  const handleClose = () => {
    form.reset({ date: today });
    resetDonorPicker();
    onClose();
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      // Append payment details to notes (no dedicated DB columns)
      let notes = values.notes || '';
      if (values.transactionRef)
        notes = `${notes}\nTransaction Ref: ${values.transactionRef}`.trim();
      if (values.checkNumber) notes = `${notes}\nCheck #: ${values.checkNumber}`.trim();
      if (values.cardLast4) notes = `${notes}\nCard: ****${values.cardLast4}`.trim();
      if (values.cardBrand) notes = `${notes}\nBrand: ${values.cardBrand}`.trim();
      if (values.cardholderName) notes = `${notes}\nCardholder: ${values.cardholderName}`.trim();

      await createDonation({
        donorName: values.donorName,
        amount: Number(values.amount),
        date: values.date,
        paymentMethod: values.paymentMethod,
        campaign: values.campaign === 'none' ? undefined : values.campaign,
        notes: notes || undefined,
        isRecurring: values.isRecurring || false,
        recurringFrequency: values.isRecurring ? values.recurringFrequency : undefined,
      });
      onSuccess?.(values);
      form.reset({ date: today });
      resetDonorPicker();
      onClose();
    } catch (error) {
      // Error is handled by mutation hook
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) handleClose();
      }}
    >
      <DialogContent className="sm:max-w-[520px] max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Record Donation</DialogTitle>
          <DialogDescription>Log a new donation transaction</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto px-0.5 -mx-0.5">
          <Form {...form}>
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="donorName"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[12px]">Donor *</FormLabel>
                    <Popover
                      open={donorPopoverOpen}
                      onOpenChange={(v) => {
                        setDonorPopoverOpen(v);
                        if (!v) resetDonorPicker();
                      }}
                    >
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            aria-expanded={donorPopoverOpen}
                            className="h-8 w-full justify-between text-[13px] font-normal"
                          >
                            {field.value || (
                              <span className="text-muted-foreground">
                                Search or create donor...
                              </span>
                            )}
                            <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-[--radix-popover-trigger-width] p-0"
                        align="start"
                      >
                        {creatingNewDonor ? (
                          <div className="p-3 space-y-2">
                            <p className="text-xs font-medium text-muted-foreground mb-2">
                              New Donor
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <Input
                                placeholder="First name"
                                className="h-8 text-[13px]"
                                value={newDonorFirstName}
                                onChange={(e) => setNewDonorFirstName(e.target.value)}
                                autoFocus
                              />
                              <Input
                                placeholder="Last name"
                                className="h-8 text-[13px]"
                                value={newDonorLastName}
                                onChange={(e) => setNewDonorLastName(e.target.value)}
                              />
                            </div>
                            <Input
                              placeholder="Email (optional)"
                              type="email"
                              className="h-8 text-[13px]"
                              value={newDonorEmail}
                              onChange={(e) => setNewDonorEmail(e.target.value)}
                            />
                            <div className="flex gap-2 pt-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="flex-1 h-7 text-[12px]"
                                onClick={() => setCreatingNewDonor(false)}
                              >
                                Back
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                className="flex-1 h-7 text-[12px]"
                                onClick={handleCreateNewDonor}
                                disabled={createDonorMutation.isPending}
                              >
                                {createDonorMutation.isPending ? <AgentDots size="sm" /> : null}
                                Create
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <Command
                            shouldFilter={false}
                            className="[&_[cmdk-input-wrapper]]:pl-3 [&_[cmdk-input-wrapper]]:pr-3 [&_[cmdk-input-wrapper]]:border-b-border/60"
                          >
                            <CommandInput
                              placeholder="Search donors..."
                              value={donorSearch}
                              onValueChange={setDonorSearch}
                            />
                            <CommandList>
                              <CommandEmpty className="py-3 text-center text-xs text-muted-foreground">
                                {donorsLoading ? 'Loading...' : 'No donors found.'}
                              </CommandEmpty>
                              <CommandGroup>
                                {filteredDonors.slice(0, 50).map((donor) => {
                                  const name = getDonorDisplayName(donor);
                                  const isSelected = field.value === name;
                                  return (
                                    <CommandItem
                                      key={donor.id}
                                      value={donor.id}
                                      onSelect={() => selectDonor(donor)}
                                      className="cursor-pointer"
                                    >
                                      <Check
                                        className={`mr-2 h-3.5 w-3.5 ${isSelected ? 'opacity-100' : 'opacity-0'}`}
                                      />
                                      <div className="flex-1 min-w-0">
                                        <span className="text-[13px]">{name}</span>
                                        {donor.email && (
                                          <span className="ml-2 text-xs text-muted-foreground truncate">
                                            {donor.email}
                                          </span>
                                        )}
                                      </div>
                                    </CommandItem>
                                  );
                                })}
                              </CommandGroup>
                              <CommandSeparator />
                              <CommandGroup>
                                <CommandItem
                                  onSelect={() => {
                                    if (donorSearch.trim()) {
                                      const parts = donorSearch.trim().split(' ');
                                      setNewDonorFirstName(parts[0] || '');
                                      setNewDonorLastName(parts.slice(1).join(' '));
                                    }
                                    setCreatingNewDonor(true);
                                  }}
                                  className="cursor-pointer"
                                >
                                  <UserPlus className="mr-2 h-3.5 w-3.5" />
                                  <span className="text-[13px]">Create new donor</span>
                                  {donorSearch.trim() && (
                                    <span className="ml-1 text-xs text-muted-foreground">
                                      "{donorSearch.trim()}"
                                    </span>
                                  )}
                                </CommandItem>
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        )}
                      </PopoverContent>
                    </Popover>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-3">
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
                          step={1}
                          placeholder="1000"
                          className="h-8 text-[13px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">Date *</FormLabel>
                      <FormControl>
                        <DatePicker
                          date={field.value ? new Date(field.value) : undefined}
                          onSelect={(d) => field.onChange(d ? d.toISOString().slice(0, 10) : '')}
                          placeholder="Pick a date"
                          className="h-8 text-[13px]"
                        />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="paymentMethod"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[12px]">Payment Method *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-8 text-[13px]">
                          <SelectValue placeholder="Select method" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="card">Credit Card</SelectItem>
                        <SelectItem value="bank">Bank Transfer (ACH)</SelectItem>
                        <SelectItem value="zelle">Zelle</SelectItem>
                        <SelectItem value="venmo">Venmo</SelectItem>
                        <SelectItem value="paypal">PayPal</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="check">Check</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              {showTransactionRef && (
                <FormField
                  control={form.control}
                  name="transactionRef"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">Transaction Reference</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Transaction ID or confirmation number"
                          className="h-8 text-[13px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />
              )}

              {showCheckNumber && (
                <FormField
                  control={form.control}
                  name="checkNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">Check Number</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. 1234" className="h-8 text-[13px]" {...field} />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />
              )}

              {showCardFields && (
                <>
                  <FormField
                    control={form.control}
                    name="cardholderName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[12px]">Cardholder Name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Name on card"
                            className="h-8 text-[13px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="cardLast4"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[12px]">Last 4 Digits</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="1234"
                              maxLength={4}
                              className="h-8 text-[13px] tabular-nums"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="cardBrand"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[12px]">Card Brand</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger className="h-8 text-[13px]">
                                <SelectValue placeholder="Select brand" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="visa">Visa</SelectItem>
                              <SelectItem value="mastercard">Mastercard</SelectItem>
                              <SelectItem value="amex">American Express</SelectItem>
                              <SelectItem value="discover">Discover</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />
                  </div>
                </>
              )}

              {/* Recurring toggle */}
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />
                    <Label
                      htmlFor="recurring-toggle"
                      className="text-[12px] font-medium cursor-pointer"
                    >
                      Recurring donation
                    </Label>
                  </div>
                  <FormField
                    control={form.control}
                    name="isRecurring"
                    render={({ field }) => (
                      <Switch
                        id="recurring-toggle"
                        checked={field.value || false}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </div>
                {isRecurring && (
                  <FormField
                    control={form.control}
                    name="recurringFrequency"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex gap-1.5">
                          {FREQUENCY_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              className={`flex-1 rounded-md border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                                field.value === opt.value
                                  ? 'border-primary bg-primary/10 text-primary'
                                  : 'border-border/60 text-muted-foreground hover:border-border hover:text-foreground'
                              }`}
                              onClick={() => field.onChange(opt.value)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />
                )}
              </div>

              <FormField
                control={form.control}
                name="campaign"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[12px]">Campaign</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || 'none'}>
                      <FormControl>
                        <SelectTrigger className="h-8 text-[13px]">
                          <SelectValue placeholder="General (no campaign)" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">General</SelectItem>
                        {campaigns.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-[11px]" />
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
                        placeholder="Any notes about this donation..."
                        className="min-h-[80px] resize-none text-[13px]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />
            </div>
          </Form>
        </form>

        <DialogFooter className="pt-4 border-t border-border/40">
          <Button type="button" variant="outline" size="sm" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSubmit}
            disabled={isSubmitting || form.formState.isSubmitting}
          >
            {isSubmitting ? <AgentDots size="sm" /> : null}
            Record Donation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
