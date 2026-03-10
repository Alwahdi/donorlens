'use client';

/**
 * CreateCampaignWizard — full-page variant
 *
 * 4-step campaign creation wizard rendered as a standalone page.
 * Mirrors the OrgOnboardingWizard layout pattern.
 *
 * Steps:
 *   1. Basics       — name, type, description
 *   2. Goal & Dates — goal amount, start/end dates
 *   3. Settings     — slug, cover image, launch status
 *   4. Review       — summary + submit
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Target,
  Settings2,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Rocket,
  CalendarDays,
  DollarSign,
  FileText,
  Link2,
  ImageIcon,
  ChevronRight,
  X,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { DatePicker } from '@dl/ui/components/ui/date-picker';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@dl/ui/components/ui/form';
import { cn } from '@/lib/utils';
import { AgentDots } from '@/components/ui/agent-loader';
import { useCampaignMutations, useConnectAccountQuery } from '@dl/api';
import { toast } from 'sonner';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 100);
}

function formatGoal(value: string | number): string {
  const n = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(n) || n <= 0) return '$0';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n);
}

// ---------------------------------------------------------------------------
// Step metadata
// ---------------------------------------------------------------------------

const STEPS = [
  { id: 1, label: 'Basics', icon: Sparkles },
  { id: 2, label: 'Goal & Dates', icon: Target },
  { id: 3, label: 'Settings', icon: Settings2 },
  { id: 4, label: 'Review', icon: CheckCircle2 },
] as const;

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const campaignSchema = z
  .object({
    name: z.string().min(1, 'Campaign name is required').max(255),
    type: z.enum(['Annual', 'Special', 'Program', 'Capital']),
    description: z.string().optional(),
    goalAmount: z.coerce
      .number({ invalid_type_error: 'Enter a valid amount' })
      .positive('Goal must be greater than $0'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().optional(),
    slug: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[a-z0-9-]+$/, 'Only lowercase letters, numbers, and hyphens'),
    imageUrl: z.string().url('Enter a valid image URL').optional().or(z.literal('')),
    status: z.enum(['draft', 'active']),
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    message: 'End date must be after start date',
    path: ['endDate'],
  });

type CampaignFormValues = z.infer<typeof campaignSchema>;

// ---------------------------------------------------------------------------
// Campaign type cards config
// ---------------------------------------------------------------------------

const CAMPAIGN_TYPES: {
  value: CampaignFormValues['type'];
  label: string;
  description: string;
  selectedClass: string;
  baseClass: string;
}[] = [
  {
    value: 'Annual',
    label: 'Annual Fund',
    description: 'Year-round giving program',
    baseClass:
      'border-slate-200 dark:border-slate-700 hover:border-violet-300 dark:hover:border-violet-700',
    selectedClass: 'border-violet-500 bg-violet-50 dark:bg-violet-950/30 dark:border-violet-500',
  },
  {
    value: 'Special',
    label: 'Special Event',
    description: 'Gala, dinner, or drive',
    baseClass:
      'border-slate-200 dark:border-slate-700 hover:border-sky-300 dark:hover:border-sky-700',
    selectedClass: 'border-sky-500 bg-sky-50 dark:bg-sky-950/30 dark:border-sky-500',
  },
  {
    value: 'Program',
    label: 'Program Fund',
    description: 'Specific program support',
    baseClass:
      'border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700',
    selectedClass:
      'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-500',
  },
  {
    value: 'Capital',
    label: 'Capital Campaign',
    description: 'Major infrastructure / endowment',
    baseClass:
      'border-slate-200 dark:border-slate-700 hover:border-amber-300 dark:hover:border-amber-700',
    selectedClass: 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-500',
  },
];

const TYPE_BADGE: Record<string, string> = {
  Annual: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
  Special: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
  Program: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  Capital: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
};

// ---------------------------------------------------------------------------
// Step indicator — same style as OrgOnboardingWizard
// ---------------------------------------------------------------------------

function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center justify-between mb-10">
      {STEPS.map((step, idx) => {
        const done = step.id < current;
        const active = step.id === current;
        const Icon = step.icon;

        return (
          <div key={step.id} className="flex items-center flex-1">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300',
                  active &&
                    'border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/20',
                  done && 'border-primary bg-primary text-primary-foreground',
                  !active && !done && 'border-slate-200 dark:border-slate-700 text-slate-400'
                )}
              >
                {done ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-4 w-4" />}
              </div>
              <div className="text-center hidden sm:block">
                <p
                  className={cn(
                    'text-xs font-medium',
                    active
                      ? 'text-primary'
                      : done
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
                  done ? 'bg-primary' : 'bg-slate-200 dark:bg-slate-700'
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
// Step 1: Basics
// ---------------------------------------------------------------------------

function StepBasics({ form, onNext }: { form: any; onNext: () => void }) {
  const validate = async () => {
    const ok = await form.trigger(['name', 'type', 'description']);
    if (ok) onNext();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Campaign basics</h2>
        <p className="text-slate-500 dark:text-slate-400">
          Give your campaign a name and choose its type.
        </p>
      </div>

      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Campaign name <span className="text-red-500">*</span>
            </FormLabel>
            <FormControl>
              <Input
                placeholder="Annual Fund 2026"
                autoFocus
                className="h-11"
                {...field}
                onChange={(e) => {
                  field.onChange(e);
                  const current = form.getValues('slug');
                  const fromOld = slugify(form.getValues('name'));
                  if (!current || current === fromOld) {
                    form.setValue('slug', slugify(e.target.value), { shouldValidate: false });
                  }
                }}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="type"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Campaign type <span className="text-red-500">*</span>
            </FormLabel>
            <div className="grid grid-cols-2 gap-3 mt-1">
              {CAMPAIGN_TYPES.map((t) => {
                const selected = field.value === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => field.onChange(t.value)}
                    className={cn(
                      'text-left rounded-xl border-2 p-4 transition-all duration-200 cursor-pointer',
                      'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                      selected ? t.selectedClass : t.baseClass
                    )}
                  >
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                      {t.label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.description}
                    </p>
                  </button>
                );
              })}
            </div>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Description</FormLabel>
            <FormControl>
              <Textarea
                placeholder="Describe the purpose and goals of this campaign…"
                className="resize-none min-h-[90px]"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <Button type="button" className="w-full h-11" onClick={validate}>
        Continue <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 2: Goal & Timeline
// ---------------------------------------------------------------------------

function StepGoal({ form, onNext, onBack }: { form: any; onNext: () => void; onBack: () => void }) {
  const goalAmount = form.watch('goalAmount');
  const startDate = form.watch('startDate');
  const endDate = form.watch('endDate');
  const type = form.watch('type');

  const durationDays =
    startDate && endDate
      ? Math.max(
          0,
          Math.ceil(
            (new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)
          )
        )
      : null;

  const validate = async () => {
    const ok = await form.trigger(['goalAmount', 'startDate', 'endDate']);
    if (ok) onNext();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Goal & timeline</h2>
        <p className="text-slate-500 dark:text-slate-400">
          Set a fundraising target and campaign duration.
        </p>
      </div>

      <FormField
        control={form.control}
        name="goalAmount"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Fundraising goal <span className="text-red-500">*</span>
            </FormLabel>
            <FormControl>
              <div className="relative">
                <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="number"
                  min={1}
                  step={1000}
                  placeholder="50,000"
                  className="h-11 pl-10"
                  {...field}
                />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Live preview card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-5">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Preview
          </span>
          {type && (
            <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', TYPE_BADGE[type])}>
              {type}
            </span>
          )}
        </div>
        <div className="flex items-end gap-2 mb-3">
          <span className="text-3xl font-bold tabular-nums text-slate-800 dark:text-slate-200">
            {formatGoal(goalAmount || 0)}
          </span>
          <span className="text-sm text-slate-400 mb-0.5">goal</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
          <div className="h-full w-0 rounded-full bg-primary" />
        </div>
        <div className="flex justify-between mt-2">
          <span className="text-xs text-slate-400">$0 raised · 0%</span>
          {durationDays !== null && (
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <CalendarDays className="h-3 w-3" />
              {durationDays} day{durationDays !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="startDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Start date <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <DatePicker
                  date={field.value ? new Date(field.value) : undefined}
                  onSelect={(d) => field.onChange(d ? d.toISOString().slice(0, 10) : '')}
                  placeholder="Pick a date"
                  className="h-11"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="endDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>End date</FormLabel>
              <FormControl>
                <DatePicker
                  date={field.value ? new Date(field.value) : undefined}
                  onSelect={(d) => field.onChange(d ? d.toISOString().slice(0, 10) : '')}
                  placeholder="Pick a date"
                  className="h-11"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="outline" className="flex-1 h-11" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button type="button" className="flex-1 h-11" onClick={validate}>
          Continue <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 3: Settings
// ---------------------------------------------------------------------------

function StepSettings({
  form,
  onNext,
  onBack,
  stripeReady,
}: {
  form: any;
  onNext: () => void;
  onBack: () => void;
  stripeReady: boolean;
}) {
  const validate = async () => {
    const ok = await form.trigger(['slug', 'imageUrl', 'status']);
    if (ok) onNext();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
        <p className="text-slate-500 dark:text-slate-400">
          Customize the URL slug, cover image, and launch status.
        </p>
      </div>

      <FormField
        control={form.control}
        name="slug"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Campaign URL slug <span className="text-red-500">*</span>
            </FormLabel>
            <FormControl>
              <div className="relative">
                <Link2 className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="annual-fund-2026"
                  className="h-11 pl-10 font-mono text-sm"
                  {...field}
                />
              </div>
            </FormControl>
            <FormDescription>
              Public URL:{' '}
              <span className="font-mono font-medium text-foreground">
                /campaigns/{field.value || 'your-slug'}
              </span>
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="imageUrl"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Cover image URL</FormLabel>
            <FormControl>
              <div className="relative">
                <ImageIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="url"
                  placeholder="https://images.unsplash.com/…"
                  className="h-11 pl-10"
                  {...field}
                />
              </div>
            </FormControl>
            <FormMessage />
            {field.value && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-3 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-video bg-slate-100 dark:bg-slate-800 relative"
              >
                <Image
                  src={field.value}
                  alt="Campaign cover preview"
                  fill
                  className="object-cover"
                />
              </motion.div>
            )}
          </FormItem>
        )}
      />

      {/* Stripe warning */}
      {!stripeReady && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30 px-4 py-3">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
            Stripe is not set up yet
          </p>
          <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
            You can save your campaign as a draft now and launch it after connecting Stripe in{' '}
            <span className="font-semibold">Settings &gt; Payments</span>.
          </p>
        </div>
      )}

      {/* Launch status picker */}
      <FormField
        control={form.control}
        name="status"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Launch status <span className="text-red-500">*</span>
            </FormLabel>
            <div className="grid grid-cols-2 gap-3 mt-1">
              {[
                {
                  value: 'draft' as const,
                  label: 'Save as Draft',
                  description: 'Keep private until ready',
                  icon: FileText,
                  selectedClass:
                    'border-slate-500 bg-slate-50 dark:bg-slate-800/60 dark:border-slate-500',
                  baseClass: 'border-slate-200 dark:border-slate-700 hover:border-slate-400',
                },
                {
                  value: 'active' as const,
                  label: 'Launch Now',
                  description: stripeReady ? 'Go live immediately' : 'Set up Stripe first',
                  icon: Rocket,
                  disabled: !stripeReady,
                  selectedClass:
                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-500',
                  baseClass: 'border-slate-200 dark:border-slate-700 hover:border-emerald-400',
                },
              ].map((opt) => {
                const selected = field.value === opt.value;
                const Icon = opt.icon;
                const isDisabled = 'disabled' in opt && opt.disabled;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => {
                      if (!isDisabled) field.onChange(opt.value);
                    }}
                    className={cn(
                      'text-left rounded-xl border-2 p-4 transition-all duration-200',
                      'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                      isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                      selected ? opt.selectedClass : opt.baseClass
                    )}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {opt.label}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{opt.description}</p>
                  </button>
                );
              })}
            </div>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="flex gap-3">
        <Button type="button" variant="outline" className="flex-1 h-11" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button type="button" className="flex-1 h-11" onClick={validate}>
          Review <ChevronRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4: Review & Launch
// ---------------------------------------------------------------------------

function StepReview({
  form,
  onBack,
  isSubmitting,
}: {
  form: any;
  onBack: () => void;
  isSubmitting: boolean;
}) {
  const v = form.getValues() as CampaignFormValues;
  const isActive = v.status === 'active';

  const Row = ({
    icon: Icon,
    label,
    value,
  }: {
    icon: React.ElementType;
    label: string;
    value: string;
  }) => (
    <div className="flex items-start gap-3 py-3 border-b border-slate-100 dark:border-slate-800 last:border-0">
      <Icon className="h-4 w-4 text-slate-400 mt-0.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
          {value || '—'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Review & launch</h2>
        <p className="text-slate-500 dark:text-slate-400">
          Confirm your campaign details before creating.
        </p>
      </div>

      {/* Summary card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
        {/* Hero header */}
        <div
          className="h-28 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent relative overflow-hidden"
          style={
            v.imageUrl
              ? {
                  backgroundImage: `url(${v.imageUrl})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }
              : {}
          }
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex items-center gap-2">
            {v.type && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white bg-black/40 backdrop-blur-sm">
                {v.type}
              </span>
            )}
            <span
              className={cn(
                'text-xs font-semibold px-2 py-0.5 rounded-full backdrop-blur-sm',
                isActive ? 'bg-emerald-500/90 text-white' : 'bg-slate-700/80 text-slate-200'
              )}
            >
              {isActive ? '● Live' : '◉ Draft'}
            </span>
          </div>
        </div>

        <div className="p-5">
          <Row icon={Sparkles} label="Campaign name" value={v.name} />
          <Row icon={DollarSign} label="Fundraising goal" value={formatGoal(v.goalAmount)} />
          <Row icon={CalendarDays} label="Start date" value={v.startDate} />
          {v.endDate && <Row icon={CalendarDays} label="End date" value={v.endDate} />}
          <Row icon={Link2} label="Public slug" value={`/campaigns/${v.slug}`} />
          {v.description && <Row icon={FileText} label="Description" value={v.description} />}
        </div>
      </div>

      <div className="flex gap-3">
        <Button
          type="button"
          variant="outline"
          className="flex-1 h-11"
          onClick={onBack}
          disabled={isSubmitting}
        >
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button
          type="submit"
          className={cn(
            'flex-1 h-11',
            isActive && 'bg-emerald-600 hover:bg-emerald-700 text-white'
          )}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <AgentDots size="sm" />
          ) : isActive ? (
            <Rocket className="mr-2 h-4 w-4" />
          ) : (
            <CheckCircle2 className="mr-2 h-4 w-4" />
          )}
          {isActive ? 'Launch campaign' : 'Save as draft'}
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main wizard component
// ---------------------------------------------------------------------------

export function CreateCampaignWizard() {
  const router = useRouter();
  const today = new Date().toISOString().split('T')[0]!;
  const [step, setStep] = useState(1);
  const { create } = useCampaignMutations();
  const { data: connectAccount } = useConnectAccountQuery();
  const stripeReady = !!connectAccount?.chargesEnabled;

  const form = useForm<CampaignFormValues>({
    resolver: zodResolver(campaignSchema),
    defaultValues: {
      name: '',
      type: 'Annual',
      description: '',
      goalAmount: '' as unknown as number,
      startDate: today,
      endDate: '',
      slug: '',
      imageUrl: '',
      status: 'draft',
    },
  });

  const { isSubmitting } = form.formState;

  const handleSubmit = form.handleSubmit(
    async (values) => {
      try {
        await create.mutateAsync({
          name: values.name,
          description: values.description || undefined,
          type: values.type,
          goal_amount: values.goalAmount,
          start_date: values.startDate,
          end_date: values.endDate || undefined,
          image_url: values.imageUrl || undefined,
          status: values.status,
        });

        toast.success(
          `Campaign "${values.name}" ${values.status === 'active' ? 'launched' : 'saved as draft'}`,
          {
            description:
              values.status === 'active'
                ? 'Your campaign is now live and accepting donations.'
                : 'You can launch it from the campaigns page when ready.',
          }
        );

        router.push('/dashboard/campaigns');
      } catch (err: any) {
        toast.error(err?.message || 'Failed to create campaign. Please try again.');
      }
    },
    (errors) => {
      const firstError = Object.entries(errors)[0];
      if (firstError) {
        const [field, error] = firstError;
        toast.error(`Validation error: ${error?.message || field}`);
        // Navigate to the step that has the error
        if (['name', 'type', 'description'].includes(field)) setStep(1);
        else if (['goalAmount', 'startDate', 'endDate'].includes(field)) setStep(2);
        else if (['slug', 'imageUrl', 'status'].includes(field)) setStep(3);
      }
    }
  );

  return (
    <div className="space-y-8">
      <StepIndicator current={step} />

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-8">
        <form onSubmit={handleSubmit}>
          <Form {...form}>
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2, ease: 'easeInOut' }}
              >
                {step === 1 && <StepBasics form={form} onNext={() => setStep(2)} />}
                {step === 2 && (
                  <StepGoal form={form} onNext={() => setStep(3)} onBack={() => setStep(1)} />
                )}
                {step === 3 && (
                  <StepSettings
                    form={form}
                    onNext={() => setStep(4)}
                    onBack={() => setStep(2)}
                    stripeReady={stripeReady}
                  />
                )}
                {step === 4 && (
                  <StepReview
                    form={form}
                    onBack={() => setStep(3)}
                    isSubmitting={isSubmitting || create.isPending}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </Form>
        </form>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-400 dark:text-slate-600">
          Step {step} of {STEPS.length}
        </p>
        <button
          type="button"
          onClick={() => router.push('/dashboard/campaigns')}
          className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 flex items-center gap-1.5 transition-colors"
        >
          <X className="h-3 w-3" /> Cancel
        </button>
      </div>
    </div>
  );
}
