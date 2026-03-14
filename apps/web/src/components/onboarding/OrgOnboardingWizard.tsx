'use client';

/**
 * OrgOnboardingWizard
 *
 * Enterprise-grade multi-step org setup wizard.
 * Steps:
 *   1. Organization Profile  — name, website, phone
 *   2. Nonprofit Details     — EIN, type, mission
 *   3. Address               — physical location
 *   4. Leadership            — authorized rep / primary contact
 *   5. Review & Submit       — attestations + final submission
 *
 * Each step auto-saves to the backend and persists across sessions.
 * Step navigation is controlled by completion state.
 */

import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  FileText,
  MapPin,
  Users,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Shield,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Loader2,
} from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@dl/ui/components/ui/form';
import { Checkbox } from '@dl/ui/components/ui/checkbox';
import { Badge } from '@dl/ui/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  useSaveOrgProfile,
  useSaveNonprofitDetails,
  useSaveAddress,
  useSaveLeadership,
  useSubmitForVerification,
  useOnboardingStatus,
  useVerifyEIN,
} from '@/hooks/useOnboarding';
import type { EINVerificationResult } from '@/api/onboarding';
import { AddressForm, type AddressInput } from '@/components/forms/AddressForm';

// ---------------------------------------------------------------------------
// Step metadata
// ---------------------------------------------------------------------------
const STEPS = [
  { id: 1, label: 'Organization', icon: Building2, description: 'Basic information' },
  { id: 2, label: 'Nonprofit Info', icon: FileText, description: 'EIN & mission' },
  { id: 3, label: 'Address', icon: MapPin, description: 'Physical location' },
  { id: 4, label: 'Leadership', icon: Users, description: 'Authorized rep' },
  { id: 5, label: 'Review', icon: Shield, description: 'Submit for review' },
] as const;

// ---------------------------------------------------------------------------
// Zod Schemas
// ---------------------------------------------------------------------------
const orgProfileSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters').max(255),
  website: z.string().url('Enter a valid URL (include https://)').optional().or(z.literal('')),
  phone: z.string().max(50).optional(),
});

const nonprofitSchema = z.object({
  einNumber: z
    .string()
    .regex(/^\d{2}-\d{7}$/, 'EIN must be in format XX-XXXXXXX (e.g. 12-3456789)')
    .optional()
    .or(z.literal('')),
  nonprofitType: z.enum(['501c3', '501c4', 'fiscal_sponsor', 'other'], {
    required_error: 'Please select your organization type',
  }),
  missionStatement: z
    .string()
    .min(50, 'Please write at least 50 characters describing your mission')
    .max(2000),
  foundedYear: z
    .string()
    .regex(/^\d{4}$/, 'Enter a valid 4-digit year')
    .optional()
    .or(z.literal('')),
  annualBudgetRange: z.enum(['under_100k', '100k_500k', '500k_1m', '1m_5m', 'over_5m']).optional(),
});

const leadershipSchema = z.object({
  title: z.string().min(2, 'Title is required (e.g. Executive Director)').max(100),
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  email: z.string().email('Valid email is required'),
  phone: z.string().max(50).optional(),
});

// ---------------------------------------------------------------------------
// Step indicator
// ---------------------------------------------------------------------------
function StepIndicator({
  currentStep,
  completedSteps,
}: {
  currentStep: number;
  completedSteps: Set<number>;
}) {
  return (
    <div className="flex items-center justify-between mb-10">
      {STEPS.map((step, idx) => {
        const isCompleted = completedSteps.has(step.id);
        const isCurrent = currentStep === step.id;
        const isPast = step.id < currentStep;
        const Icon = step.icon;

        return (
          <div key={step.id} className="flex items-center flex-1">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300',
                  isCurrent &&
                    'border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/20',
                  isPast || isCompleted
                    ? 'border-primary bg-primary text-primary-foreground'
                    : !isCurrent && 'border-slate-200 dark:border-slate-700 text-slate-400'
                )}
              >
                {isPast || (isCompleted && !isCurrent) ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
              </div>
              <div className="text-center hidden sm:block">
                <p
                  className={cn(
                    'text-xs font-medium',
                    isCurrent
                      ? 'text-primary'
                      : isPast || isCompleted
                        ? 'text-slate-600 dark:text-slate-400'
                        : 'text-slate-400'
                  )}
                >
                  {step.label}
                </p>
              </div>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={cn(
                  'flex-1 h-0.5 mx-2 transition-all duration-500',
                  isPast || isCompleted ? 'bg-primary' : 'bg-slate-200 dark:bg-slate-700'
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 1: Org Profile
// ---------------------------------------------------------------------------
function StepOrgProfile({
  onNext,
  savedData,
}: {
  onNext: () => void;
  savedData?: Record<string, any>;
}) {
  const saveProfile = useSaveOrgProfile(onNext);
  const form = useForm({
    resolver: zodResolver(orgProfileSchema),
    defaultValues: {
      name: savedData?.name ?? '',
      website: savedData?.website ?? '',
      phone: savedData?.phone ?? '',
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((data) => saveProfile.mutate(data))} className="space-y-6">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight">Tell us about your organization</h2>
          <p className="text-slate-500 dark:text-slate-400">
            This information will appear on your public donation pages and receipts.
          </p>
        </div>

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Organization name <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <Input placeholder="Helping Hands Foundation" autoFocus {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="website"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Website</FormLabel>
              <FormControl>
                <Input placeholder="https://yourorg.org" type="url" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Phone number</FormLabel>
              <FormControl>
                <Input placeholder="+1 (555) 000-0000" type="tel" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="w-full" disabled={saveProfile.isPending}>
          {saveProfile.isPending ? <AgentDots size="sm" /> : null}
          Continue <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </form>
    </Form>
  );
}

// ---------------------------------------------------------------------------
// EIN Verification Badge
// ---------------------------------------------------------------------------
function EINVerificationBadge({
  result,
  isLoading,
}: {
  result: EINVerificationResult | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-slate-500 text-sm mt-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Checking IRS records…</span>
      </div>
    );
  }

  if (!result) return null;

  if (result.verified) {
    return (
      <div
        role="alert"
        className="mt-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/20 p-3 space-y-1"
      >
        <div className="flex items-center gap-2">
          <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
            EIN verified — {result.organization?.name}
          </span>
        </div>
        {result.organization && (
          <p className="text-xs text-emerald-700 dark:text-emerald-300 pl-6">
            {[result.organization.city, result.organization.state].filter(Boolean).join(', ')}
            {result.organization.subsection ? ` · ${result.organization.subsection}` : ''}
          </p>
        )}
      </div>
    );
  }

  // EIN found but name mismatch
  if (!result.verified && result.organization) {
    return (
      <div
        role="alert"
        className="mt-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20 p-3 space-y-1"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
          <span className="text-sm font-semibold text-amber-800 dark:text-amber-200">
            EIN found — name mismatch
          </span>
        </div>
        {result.reasons?.map((r, i) => (
          <p key={i} className="text-xs text-amber-700 dark:text-amber-300 pl-6">
            {r}
          </p>
        ))}
      </div>
    );
  }

  // EIN not found
  return (
    <div
      role="alert"
      className="mt-2 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/20 p-3"
    >
      <div className="flex items-center gap-2">
        <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0" />
        <span className="text-sm font-semibold text-red-800 dark:text-red-200">
          EIN not found in IRS records
        </span>
      </div>
      <p className="text-xs text-red-600 dark:text-red-400 pl-6 mt-1">
        Double-check your EIN. You can still proceed — our team will verify manually.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 2: Nonprofit Details
// ---------------------------------------------------------------------------
function StepNonprofitDetails({
  onNext,
  onBack,
  savedData,
}: {
  onNext: () => void;
  onBack: () => void;
  savedData?: Record<string, any>;
}) {
  const saveDetails = useSaveNonprofitDetails(onNext);
  const { verify, result: einResult, isVerifying, reset: resetEIN } = useVerifyEIN();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const form = useForm({
    resolver: zodResolver(nonprofitSchema),
    defaultValues: {
      einNumber: savedData?.einNumber ?? '',
      nonprofitType: savedData?.nonprofitType ?? undefined,
      missionStatement: savedData?.missionStatement ?? '',
      foundedYear: savedData?.foundedYear ? String(savedData.foundedYear) : '',
      annualBudgetRange: savedData?.annualBudgetRange ?? undefined,
    },
  });

  function handleEINChange(value: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    resetEIN();

    // Strip non-digit/dash chars and auto-format as XX-XXXXXXX
    const digits = value.replace(/\D/g, '').slice(0, 9);
    if (digits.length === 0) return;

    let formatted = digits;
    if (digits.length > 2) formatted = `${digits.slice(0, 2)}-${digits.slice(2)}`;

    form.setValue('einNumber', formatted, { shouldValidate: false });

    if (digits.length === 9) {
      debounceRef.current = setTimeout(() => {
        verify(digits);
      }, 500);
    }
  }

  // Auto-fill city/state from ProPublica data if address step hasn't been filled yet
  const verifiedOrg = einResult?.organization;

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => {
          saveDetails.mutate({
            ...data,
            foundedYear: data.foundedYear ? parseInt(data.foundedYear) : undefined,
          } as any);
        })}
        className="space-y-6"
      >
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight">Nonprofit details</h2>
          <p className="text-slate-500 dark:text-slate-400">
            Required for verification and tax-receipt issuance. Your EIN is used to confirm your
            nonprofit status.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="nonprofitType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Organization type <span className="text-red-500">*</span>
                </FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="501c3">501(c)(3) — Public Charity</SelectItem>
                    <SelectItem value="501c4">501(c)(4) — Social Welfare</SelectItem>
                    <SelectItem value="fiscal_sponsor">Fiscal Sponsored Project</SelectItem>
                    <SelectItem value="other">Other Nonprofit</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="einNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>EIN (Employer Identification Number)</FormLabel>
                <FormControl>
                  <Input
                    placeholder="12-3456789"
                    {...field}
                    onChange={(e) => {
                      field.onChange(e);
                      handleEINChange(e.target.value);
                    }}
                  />
                </FormControl>
                <FormDescription className="text-xs">Format: XX-XXXXXXX</FormDescription>
                <FormMessage />
                <EINVerificationBadge result={einResult} isLoading={isVerifying} />
                {verifiedOrg && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Location from IRS records:{' '}
                    <strong>
                      {[verifiedOrg.city, verifiedOrg.state].filter(Boolean).join(', ')}
                    </strong>
                  </p>
                )}
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="foundedYear"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Year founded</FormLabel>
                <FormControl>
                  <Input placeholder="2008" maxLength={4} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="annualBudgetRange"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Annual budget range</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select range" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="under_100k">Under $100K</SelectItem>
                    <SelectItem value="100k_500k">$100K – $500K</SelectItem>
                    <SelectItem value="500k_1m">$500K – $1M</SelectItem>
                    <SelectItem value="1m_5m">$1M – $5M</SelectItem>
                    <SelectItem value="over_5m">Over $5M</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="missionStatement"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Mission statement <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Describe your organization's mission and the communities you serve..."
                  className="min-h-[120px] resize-none"
                  {...field}
                />
              </FormControl>
              <FormDescription className="text-xs">
                {field.value?.length ?? 0}/2000 characters · minimum 50
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex gap-3">
          <Button type="button" variant="outline" onClick={onBack} className="flex-1">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>
          <Button type="submit" className="flex-1" disabled={saveDetails.isPending}>
            {saveDetails.isPending ? <AgentDots size="sm" /> : null}
            Continue <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </form>
    </Form>
  );
}

// ---------------------------------------------------------------------------
// Step 3: Address
// ---------------------------------------------------------------------------
function StepAddress({
  onNext,
  onBack,
  savedData,
}: {
  onNext: () => void;
  onBack: () => void;
  savedData?: Record<string, any>;
}) {
  const saveAddress = useSaveAddress(onNext);
  const [addressValue, setAddressValue] = useState<AddressInput>({
    street1: savedData?.addressLine1 ?? '',
    street2: savedData?.addressLine2 ?? undefined,
    city: savedData?.city ?? '',
    state: savedData?.state ?? '',
    zip: savedData?.postalCode ?? '',
    country: savedData?.country ?? 'US',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!addressValue.street1 || addressValue.street1.length < 5) {
      errors.street1 = 'Street address must be at least 5 characters';
    }
    if (!addressValue.city || addressValue.city.length < 2) {
      errors.city = 'City is required';
    }
    if (!addressValue.state || addressValue.state.length !== 2) {
      errors.state = 'State is required';
    }
    if (!addressValue.zip || !/^\d{5}(-\d{4})?$/.test(addressValue.zip)) {
      errors.zip = 'Valid ZIP code is required';
    }
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});
    saveAddress.mutate({
      addressLine1: addressValue.street1,
      addressLine2: addressValue.street2,
      city: addressValue.city,
      state: addressValue.state,
      postalCode: addressValue.zip,
      country: addressValue.country ?? 'US',
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-bold tracking-tight">Organization address</h2>
        <p className="text-slate-500 dark:text-slate-400">
          Your registered physical address. Required for compliance and donor receipts.
        </p>
      </div>

      <AddressForm value={addressValue} onChange={setAddressValue} errors={formErrors} />

      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={onBack} className="flex-1">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button type="submit" className="flex-1" disabled={saveAddress.isPending}>
          {saveAddress.isPending ? <AgentDots size="sm" /> : null}
          Continue <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Step 4: Leadership
// ---------------------------------------------------------------------------
function StepLeadership({
  onNext,
  onBack,
  savedData,
}: {
  onNext: () => void;
  onBack: () => void;
  savedData?: Record<string, any>;
}) {
  const saveLeadership = useSaveLeadership(onNext);
  const form = useForm({
    resolver: zodResolver(leadershipSchema),
    defaultValues: {
      title: savedData?.title ?? '',
      firstName: savedData?.firstName ?? '',
      lastName: savedData?.lastName ?? '',
      email: savedData?.email ?? '',
      phone: savedData?.phone ?? '',
    },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => saveLeadership.mutate(data))}
        className="space-y-6"
      >
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight">Authorized representative</h2>
          <p className="text-slate-500 dark:text-slate-400">
            The individual legally authorized to act on behalf of the organization. Their
            information may appear on official documents and donor receipts.
          </p>
        </div>

        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Title / Role <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <Input placeholder="Executive Director" {...field} />
              </FormControl>
              <FormDescription className="text-xs">
                E.g. Executive Director, CEO, President
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  First name <span className="text-red-500">*</span>
                </FormLabel>
                <FormControl>
                  <Input placeholder="Jane" autoComplete="given-name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Last name <span className="text-red-500">*</span>
                </FormLabel>
                <FormControl>
                  <Input placeholder="Smith" autoComplete="family-name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Email <span className="text-red-500">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="jane@yourorg.org"
                    autoComplete="email"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone</FormLabel>
                <FormControl>
                  <Input type="tel" placeholder="+1 (555) 000-0000" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex gap-3">
          <Button type="button" variant="outline" onClick={onBack} className="flex-1">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>
          <Button type="submit" className="flex-1" disabled={saveLeadership.isPending}>
            {saveLeadership.isPending ? <AgentDots size="sm" /> : null}
            Continue <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </form>
    </Form>
  );
}

// ---------------------------------------------------------------------------
// Step 5: Review & Submit
// ---------------------------------------------------------------------------
function StepReview({ onBack }: { onBack: () => void }) {
  const { data: status } = useOnboardingStatus();
  const submit = useSubmitForVerification();
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [attestAccepted, setAttestAccepted] = useState(false);

  const allAccepted = termsAccepted && privacyAccepted && attestAccepted;

  const ReviewItem = ({ label, done }: { label: string; done: boolean }) => (
    <div className="flex items-center gap-3 py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
      <div
        className={cn(
          'h-5 w-5 rounded-full flex items-center justify-center flex-shrink-0',
          done ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-slate-100 dark:bg-slate-800'
        )}
      >
        <CheckCircle2
          className={cn(
            'h-3.5 w-3.5',
            done ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
          )}
        />
      </div>
      <span
        className={cn('text-sm', done ? 'text-slate-700 dark:text-slate-300' : 'text-slate-400')}
      >
        {label}
      </span>
      {!done && (
        <Badge variant="outline" className="ml-auto text-xs text-amber-600 border-amber-200">
          Incomplete
        </Badge>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-bold tracking-tight">Review & submit</h2>
        <p className="text-slate-500 dark:text-slate-400">
          Our team will review your application within <strong>1–2 business days</strong>. Once
          approved, you'll be able to start collecting donations.
        </p>
      </div>

      {/* Checklist */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
          Setup checklist
        </p>
        <ReviewItem label="Organization profile" done={!!status?.steps.orgProfile} />
        <ReviewItem
          label="Nonprofit details (EIN & mission)"
          done={!!status?.steps.nonprofitDetails}
        />
        <ReviewItem label="Physical address" done={!!status?.steps.address} />
        <ReviewItem label="Authorized representative" done={!!status?.steps.leadership} />
      </div>

      {/* Review timeline info */}
      <div className="rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/20 p-5 space-y-3">
        <div className="flex items-start gap-3">
          <Shield className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-blue-800 dark:text-blue-200">
              What happens next?
            </p>
            <ul className="text-sm text-blue-700 dark:text-blue-300 space-y-1 list-disc list-inside">
              <li>Our compliance team reviews your information</li>
              <li>We verify your EIN with the IRS database</li>
              <li>You'll receive an email when your status is updated</li>
              <li>Payment collection is enabled immediately upon approval</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Attestations */}
      <div className="space-y-4">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
          Required agreements
        </p>

        <label className="flex items-start gap-3 cursor-pointer">
          <Checkbox
            checked={termsAccepted}
            onCheckedChange={(v) => setTermsAccepted(!!v)}
            className="mt-0.5"
          />
          <span className="text-sm text-slate-600 dark:text-slate-400">
            I agree to the{' '}
            <a href="/terms" target="_blank" className="text-primary underline underline-offset-2">
              Terms of Service
            </a>{' '}
            and understand that my organization is subject to platform policies.
          </span>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <Checkbox
            checked={privacyAccepted}
            onCheckedChange={(v) => setPrivacyAccepted(!!v)}
            className="mt-0.5"
          />
          <span className="text-sm text-slate-600 dark:text-slate-400">
            I have read and agree to the{' '}
            <a
              href="/privacy"
              target="_blank"
              className="text-primary underline underline-offset-2"
            >
              Privacy Policy
            </a>
            .
          </span>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <Checkbox
            checked={attestAccepted}
            onCheckedChange={(v) => setAttestAccepted(!!v)}
            className="mt-0.5"
          />
          <span className="text-sm text-slate-600 dark:text-slate-400">
            I attest that the information provided is accurate and that my organization is a
            legitimate nonprofit entity. I understand that providing false information may result in
            account termination.
          </span>
        </label>
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={onBack} className="flex-1">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button
          className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground"
          disabled={!allAccepted || submit.isPending || !status?.steps.leadership}
          onClick={() => submit.mutate()}
        >
          {submit.isPending ? <AgentDots size="sm" /> : <Shield className="mr-2 h-4 w-4" />}
          Submit for verification
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Wizard
// ---------------------------------------------------------------------------
export function OrgOnboardingWizard() {
  const [currentStep, setCurrentStep] = useState(1);
  const { data: status } = useOnboardingStatus();
  const draftData = status?.draftData ?? {};
  const stepKeyMap: Record<number, keyof NonNullable<typeof status>['steps']> = {
    1: 'orgProfile',
    2: 'nonprofitDetails',
    3: 'address',
    4: 'leadership',
    5: 'reviewSubmit',
  };
  const completedSteps = new Set(
    STEPS.filter((s) => {
      const key = stepKeyMap[s.id];
      return key && status?.steps?.[key];
    }).map((s) => s.id)
  );

  const goNext = () => setCurrentStep((s) => Math.min(s + 1, STEPS.length));
  const goBack = () => setCurrentStep((s) => Math.max(s - 1, 1));

  return (
    <div className="space-y-8">
      <StepIndicator currentStep={currentStep} completedSteps={completedSteps} />

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
          >
            {currentStep === 1 && <StepOrgProfile onNext={goNext} savedData={draftData.profile} />}
            {currentStep === 2 && (
              <StepNonprofitDetails
                onNext={goNext}
                onBack={goBack}
                savedData={draftData.nonprofit}
              />
            )}
            {currentStep === 3 && (
              <StepAddress onNext={goNext} onBack={goBack} savedData={draftData.address} />
            )}
            {currentStep === 4 && (
              <StepLeadership onNext={goNext} onBack={goBack} savedData={draftData.leadership} />
            )}
            {currentStep === 5 && <StepReview onBack={goBack} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <p className="text-center text-xs text-slate-400 dark:text-slate-600">
        Step {currentStep} of {STEPS.length} · Your progress is saved automatically
      </p>
    </div>
  );
}
