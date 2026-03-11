'use client';

import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { toast } from 'sonner';
import { ChevronDown, CheckCircle2, AlertCircle } from 'lucide-react';
import { EntityFormSheet } from '@/components/ui/entity-form-sheet';
import { SmartInput } from '@/components/ui/smart-input';
import { useDonorMutations, type Donor } from '@dl/api';
import { cn } from '@dl/ui/lib/utils';
import { ContentAssistButton } from '@/components/content-assist';
import { recordFieldValues } from '@/hooks/useFieldHistory';

const US_STATES = [
  'AL',
  'AK',
  'AZ',
  'AR',
  'CA',
  'CO',
  'CT',
  'DE',
  'FL',
  'GA',
  'HI',
  'ID',
  'IL',
  'IN',
  'IA',
  'KS',
  'KY',
  'LA',
  'ME',
  'MD',
  'MA',
  'MI',
  'MN',
  'MS',
  'MO',
  'MT',
  'NE',
  'NV',
  'NH',
  'NJ',
  'NM',
  'NY',
  'NC',
  'ND',
  'OH',
  'OK',
  'OR',
  'PA',
  'RI',
  'SC',
  'SD',
  'TN',
  'TX',
  'UT',
  'VT',
  'VA',
  'WA',
  'WV',
  'WI',
  'WY',
  'DC',
];

const COUNTRY_CODES = [
  { id: 'US', code: '+1', flag: '🇺🇸' },
  { id: 'CA', code: '+1', flag: '🇨🇦' },
  { id: 'GB', code: '+44', flag: '🇬🇧' },
  { id: 'AU', code: '+61', flag: '🇦🇺' },
  { id: 'DE', code: '+49', flag: '🇩🇪' },
  { id: 'FR', code: '+33', flag: '🇫🇷' },
  { id: 'JP', code: '+81', flag: '🇯🇵' },
  { id: 'IN', code: '+91', flag: '🇮🇳' },
  { id: 'BR', code: '+55', flag: '🇧🇷' },
  { id: 'MX', code: '+52', flag: '🇲🇽' },
  { id: 'AE', code: '+971', flag: '🇦🇪' },
  { id: 'SA', code: '+966', flag: '🇸🇦' },
  { id: 'CN', code: '+86', flag: '🇨🇳' },
  { id: 'KR', code: '+82', flag: '🇰🇷' },
];

function getCountryCode(selectValue: string): string {
  const cc = COUNTRY_CODES.find((c) => c.id === selectValue);
  return cc?.code ?? '+1';
}

function getCountryId(dialCode: string): string {
  const cc = COUNTRY_CODES.find((c) => c.code === dialCode);
  return cc?.id ?? 'US';
}

// Format digits into (XXX) XXX-XXXX
function formatPhoneDisplay(digits: string): string {
  const d = digits.replace(/\D/g, '').slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

// Strip a stored phone like "+1 (555) 123-4567" into { countryId, digits }
function parseStoredPhone(phone: string): { countryId: string; digits: string } {
  const stripped = phone.replace(/[\s()-]/g, '');
  // Sort by code length descending so +971 matches before +9
  const sorted = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);
  for (const cc of sorted) {
    if (stripped.startsWith(cc.code)) {
      return { countryId: cc.id, digits: stripped.slice(cc.code.length) };
    }
  }
  return { countryId: 'US', digits: stripped.replace(/\D/g, '') };
}

// ─── Schema ───────────────────────────────────────────────────────────────────

const donorFormSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(50, 'Too long'),
  lastName: z.string().min(1, 'Last name is required').max(50, 'Too long'),
  email: z.union([z.literal(''), z.string().email('Enter a valid email address')]),
  phoneDigits: z.union([z.literal(''), z.string().regex(/^\d{10}$/, 'Phone must be 10 digits')]),
  phoneCountryId: z.string().default('US'),
  donorStatus: z.enum(['active', 'lapsed', 'prospect', 'inactive']).default('prospect'),
  notes: z.string().max(2000, 'Notes too long').optional(),
  addressLine1: z.string().max(200).optional(),
  addressLine2: z.string().max(200).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(50).optional(),
  postalCode: z
    .union([z.literal(''), z.string().regex(/^\d{5}(-\d{4})?$/, 'Enter a valid ZIP (e.g. 10001)')])
    .optional(),
  country: z.string().max(50).optional(),
  tags: z.string().optional(),
});

type DonorFormValues = z.infer<typeof donorFormSchema>;

// ─── Component ────────────────────────────────────────────────────────────────

interface AddDonorSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  donor?: Donor;
}

export function AddDonorSheet({ open, onClose, onSuccess, donor }: AddDonorSheetProps) {
  const isEditing = !!donor;
  const { create, update } = useDonorMutations();
  const [showAddress, setShowAddress] = useState(false);

  const form = useForm<DonorFormValues>({
    resolver: zodResolver(donorFormSchema),
    mode: 'onChange',
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phoneDigits: '',
      phoneCountryId: 'US',
      donorStatus: 'prospect',
      notes: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      state: '',
      postalCode: '',
      country: '',
      tags: '',
    },
  });

  useEffect(() => {
    if (donor && open) {
      const parsed = donor.phone ? parseStoredPhone(donor.phone) : { countryId: 'US', digits: '' };
      form.reset({
        firstName: donor.firstName ?? '',
        lastName: donor.lastName ?? '',
        email: donor.email ?? '',
        phoneDigits: parsed.digits,
        phoneCountryId: parsed.countryId,
        donorStatus: donor.donorStatus ?? 'prospect',
        notes: donor.notes ?? '',
        addressLine1: donor.addressLine1 ?? '',
        addressLine2: donor.addressLine2 ?? '',
        city: donor.city ?? '',
        state: donor.state ?? '',
        postalCode: donor.postalCode ?? '',
        country: donor.country ?? '',
        tags: Array.isArray(donor.tags)
          ? donor.tags.join(', ')
          : typeof donor.tags === 'string'
            ? donor.tags
            : '',
      });
      const hasAddress = donor.addressLine1 || donor.city || donor.state || donor.postalCode;
      if (hasAddress) setShowAddress(true);
    } else if (!donor && open) {
      form.reset();
      setShowAddress(false);
    }
  }, [donor, open, form]);

  const { isSubmitting, errors, dirtyFields } = form.formState;

  const handlePhoneInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value.replace(/\D/g, '').slice(0, 10);
      form.setValue('phoneDigits', raw, { shouldValidate: true, shouldDirty: true });
    },
    [form]
  );

  const handleSubmit = form.handleSubmit(async (values) => {
    const phone = values.phoneDigits
      ? `${getCountryCode(values.phoneCountryId)} ${formatPhoneDisplay(values.phoneDigits)}`
      : undefined;

    const payload = {
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email || undefined,
      phone,
      donorStatus: values.donorStatus,
      notes: values.notes || undefined,
      addressLine1: values.addressLine1 || undefined,
      addressLine2: values.addressLine2 || undefined,
      city: values.city || undefined,
      state: values.state || undefined,
      postalCode: values.postalCode || undefined,
      country: values.country || undefined,
      tags: values.tags
        ? values.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : undefined,
    };

    if (isEditing) {
      await update.mutateAsync(
        { id: donor.id, data: payload },
        {
          onSuccess: () => {
            recordFieldValues({
              'donor:city': values.city,
              'donor:state': values.state,
              'donor:country': values.country,
              'donor:postalCode': values.postalCode,
              'donor:tags': values.tags,
            });
            toast.success(`${values.firstName} ${values.lastName} updated`);
            onSuccess?.();
            onClose();
          },
          onError: (err) => {
            toast.error(err instanceof Error ? err.message : 'Failed to update donor');
          },
        }
      );
    } else {
      await create.mutateAsync(payload, {
        onSuccess: () => {
          recordFieldValues({
            'donor:city': values.city,
            'donor:state': values.state,
            'donor:country': values.country,
            'donor:postalCode': values.postalCode,
            'donor:tags': values.tags,
          });
          toast.success(`${values.firstName} ${values.lastName} added`);
          onSuccess?.();
          form.reset();
          onClose();
        },
        onError: (err) => {
          toast.error(err instanceof Error ? err.message : 'Failed to add donor');
        },
      });
    }
  });

  // Live validation indicator helper
  const fieldStatus = (name: keyof DonorFormValues) => {
    const value = form.watch(name);
    const hasError = !!errors[name];
    const isDirty = !!dirtyFields[name];
    const hasValue = typeof value === 'string' && value.length > 0;
    if (!isDirty && !hasValue) return null;
    if (hasError) return 'error';
    if (hasValue) return 'valid';
    return null;
  };

  const StatusIcon = ({ name }: { name: keyof DonorFormValues }) => {
    const status = fieldStatus(name);
    if (!status) return null;
    if (status === 'valid') return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />;
    return <AlertCircle className="h-3.5 w-3.5 text-red-500" />;
  };

  return (
    <EntityFormSheet
      open={open}
      onClose={() => {
        form.reset();
        setShowAddress(false);
        onClose();
      }}
      title={isEditing ? 'Edit Donor' : 'Add Donor'}
      subtitle={
        isEditing ? 'Update donor information' : 'Register a new donor to your organization'
      }
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting || create.isPending || update.isPending}
      submitLabel={isEditing ? 'Save Changes' : 'Add Donor'}
    >
      <Form {...form}>
        <div className="grid grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">First Name *</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input placeholder="Sarah" className="h-8 text-[13px] pr-7" {...field} />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2">
                      <StatusIcon name="firstName" />
                    </div>
                  </div>
                </FormControl>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Last Name *</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input placeholder="Johnson" className="h-8 text-[13px] pr-7" {...field} />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2">
                      <StatusIcon name="lastName" />
                    </div>
                  </div>
                </FormControl>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Email</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type="email"
                    placeholder="sarah@example.com"
                    className={cn(
                      'h-8 text-[13px] pr-7',
                      errors.email &&
                        field.value &&
                        'border-red-500/50 focus-visible:ring-red-500/30'
                    )}
                    {...field}
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2">
                    <StatusIcon name="email" />
                  </div>
                </div>
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        {/* Phone with country code */}
        <FormField
          control={form.control}
          name="phoneDigits"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Phone</FormLabel>
              <FormControl>
                <div className="flex gap-2">
                  <Select
                    value={form.watch('phoneCountryId')}
                    onValueChange={(v) => form.setValue('phoneCountryId', v)}
                  >
                    <SelectTrigger className="h-8 text-[12px] w-[90px] shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRY_CODES.map((cc) => (
                        <SelectItem key={cc.id} value={cc.id} className="text-[12px]">
                          {cc.flag} {cc.code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="relative flex-1">
                    <Input
                      placeholder="(555) 000-0000"
                      className={cn(
                        'h-8 text-[13px] pr-7 tabular-nums',
                        errors.phoneDigits && field.value && 'border-red-500/50'
                      )}
                      value={formatPhoneDisplay(field.value ?? '')}
                      onChange={handlePhoneInput}
                      inputMode="numeric"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2">
                      <StatusIcon name="phoneDigits" />
                    </div>
                  </div>
                </div>
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="donorStatus"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Status</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger className="h-8 text-[13px]">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="prospect">Prospect</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="lapsed">Lapsed</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        {/* Collapsible Address Section */}
        <div className="border-t pt-2">
          <button
            type="button"
            onClick={() => setShowAddress(!showAddress)}
            className="flex w-full items-center justify-between py-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Address
            <ChevronDown
              className={cn('h-3.5 w-3.5 transition-transform', showAddress && 'rotate-180')}
            />
          </button>
          {showAddress && (
            <div className="space-y-3 pt-2">
              <FormField
                control={form.control}
                name="addressLine1"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[12px]">Address Line 1</FormLabel>
                    <FormControl>
                      <Input placeholder="123 Main St" className="h-8 text-[13px]" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="addressLine2"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[12px]">Address Line 2</FormLabel>
                    <FormControl>
                      <Input placeholder="Suite 100" className="h-8 text-[13px]" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">City</FormLabel>
                      <FormControl>
                        <SmartInput
                          fieldKey="donor:city"
                          placeholder="New York"
                          className="h-8 text-[13px]"
                          onSuggestionSelect={(v) => field.onChange(v)}
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">State</FormLabel>
                      <FormControl>
                        <SmartInput
                          fieldKey="donor:state"
                          placeholder="NY"
                          className="h-8 text-[13px]"
                          extraSuggestions={US_STATES}
                          onSuggestionSelect={(v) => field.onChange(v)}
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="postalCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">ZIP Code</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            placeholder="10001"
                            className={cn(
                              'h-8 text-[13px] pr-7 tabular-nums',
                              errors.postalCode && field.value && 'border-red-500/50'
                            )}
                            inputMode="numeric"
                            maxLength={10}
                            {...field}
                          />
                          <div className="absolute right-2 top-1/2 -translate-y-1/2">
                            <StatusIcon name="postalCode" />
                          </div>
                        </div>
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">Country</FormLabel>
                      <FormControl>
                        <SmartInput
                          fieldKey="donor:country"
                          placeholder="US"
                          className="h-8 text-[13px]"
                          extraSuggestions={[
                            'US',
                            'CA',
                            'UK',
                            'AU',
                            'DE',
                            'FR',
                            'JP',
                            'IN',
                            'BR',
                            'MX',
                          ]}
                          onSuggestionSelect={(v) => field.onChange(v)}
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </div>
          )}
        </div>

        <FormField
          control={form.control}
          name="tags"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Tags</FormLabel>
              <FormControl>
                <SmartInput
                  fieldKey="donor:tags"
                  placeholder="major-donor, board-member"
                  className="h-8 text-[13px]"
                  onSuggestionSelect={(v) => field.onChange(v)}
                  {...field}
                  value={typeof field.value === 'string' ? field.value : ''}
                />
              </FormControl>
              <p className="text-[10px] text-muted-foreground">Comma-separated</p>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <FormLabel className="text-[12px]">Notes</FormLabel>
                <ContentAssistButton
                  recipeId="donor-notes"
                  context={{
                    donorName:
                      `${form.getValues('firstName')} ${form.getValues('lastName')}`.trim(),
                    status: form.getValues('donorStatus'),
                    tags: form.getValues('tags'),
                  }}
                  onAccept={(text) => form.setValue('notes', text)}
                  disabled={!form.getValues('firstName')}
                />
              </div>
              <FormControl>
                <Textarea
                  placeholder="Any additional notes about this donor..."
                  className="min-h-[80px] resize-none text-[13px]"
                  {...field}
                />
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />
      </Form>
    </EntityFormSheet>
  );
}
