'use client';

/**
 * CreateCampaignWizard
 *
 * 4-step campaign creation/edit wizard rendered in a centered Dialog.
 * Supports both create and edit modes via the optional `campaign` prop.
 *
 * Steps:
 *   1. Basics       — name, type, description
 *   2. Goal & Dates — goal amount, start/end dates
 *   3. Settings     — slug, cover image, launch status
 *   4. Review       — summary + submit
 */

import { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@dl/ui/components/ui/dialog';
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
import { useCampaignMutations, useConnectAccountQuery, type Campaign } from '@dl/api';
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

function toDateString(d?: string | Date | null): string {
  if (!d) return '';
  try {
    const date = typeof d === 'string' ? new Date(d) : d;
    return date.toISOString().split('T')[0]!;
  } catch {
    return '';
  }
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
// Zod schema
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
    status: z.enum(['draft', 'active', 'paused', 'completed']),
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    message: 'End date must be after start date',
    path: ['endDate'],
  });

type CampaignFormValues = z.infer<typeof campaignSchema>;

// ---------------------------------------------------------------------------
// Campaign type cards
// ---------------------------------------------------------------------------

const CAMPAIGN_TYPES: {
  value: CampaignFormValues['type'];
  label: string;
  description: string;
  color: string;
}[] = [
  {
    value: 'Annual',
    label: 'Annual Fund',
    description: 'Year-round giving program',
    color:
      'border-violet-200 dark:border-violet-800 hover:border-violet-400 data-[selected]:border-violet-500 data-[selected]:bg-violet-50 dark:data-[selected]:bg-violet-950/30',
  },
  {
    value: 'Special',
    label: 'Special Event',
    description: 'Gala, dinner, or drive',
    color:
      'border-sky-200 dark:border-sky-800 hover:border-sky-400 data-[selected]:border-sky-500 data-[selected]:bg-sky-50 dark:data-[selected]:bg-sky-950/30',
  },
  {
    value: 'Program',
    label: 'Program Fund',
    description: 'Specific program support',
    color:
      'border-emerald-200 dark:border-emerald-800 hover:border-emerald-400 data-[selected]:border-emerald-500 data-[selected]:bg-emerald-50 dark:data-[selected]:bg-emerald-950/30',
  },
  {
    value: 'Capital',
    label: 'Capital Campaign',
    description: 'Major infrastructure / endowment',
    color:
      'border-amber-200 dark:border-amber-800 hover:border-amber-400 data-[selected]:border-amber-500 data-[selected]:bg-amber-50 dark:data-[selected]:bg-amber-950/30',
  },
];

const TYPE_BADGE_STYLES: Record<string, string> = {
  Annual: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
  Special: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
  Program: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  Capital: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
};

// ---------------------------------------------------------------------------
// Step indicator
// ---------------------------------------------------------------------------

function WizardSteps({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-0">
      {STEPS.map((step, idx) => {
        const done = step.id < current;
        const active = step.id === current;
        const Icon = step.icon;
        return (
          <div key={step.id} className="flex items-center">
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  'h-8 w-8 rounded-full flex items-center justify-center border-2 transition-all duration-300 text-xs font-bold',
                  active &&
                    'border-primary bg-primary text-primary-foreground shadow-md shadow-primary/25',
                  done && 'border-primary bg-primary text-primary-foreground',
                  !active && !done && 'border-slate-200 dark:border-slate-700 text-slate-400'
                )}
              >
                {done ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-3.5 w-3.5" />}
              </div>
              <span
                className={cn(
                  'text-[10px] font-medium hidden sm:block',
                  active ? 'text-primary' : done ? 'text-slate-500' : 'text-slate-400'
                )}
              >
                {step.label}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={cn(
                  'w-8 sm:w-12 h-px mb-4 transition-all duration-500 mx-1',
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

function Step1({ form, onNext }: { form: any; onNext: () => void }) {
  const validate = async () => {
    const ok = await form.trigger(['name', 'type', 'description']);
    if (ok) onNext();
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold tracking-tight">Campaign basics</h3>
        <p className="text-sm text-muted-foreground mt-0.5">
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
                className="h-10 text-sm"
                {...field}
                onChange={(e) => {
                  field.onChange(e);
                  const currentSlug = form.getValues('slug');
                  const expectedSlug = slugify(form.getValues('name'));
                  if (!currentSlug || currentSlug === expectedSlug) {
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
            <div className="grid grid-cols-2 gap-2.5 mt-1">
              {CAMPAIGN_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  data-selected={field.value === t.value ? '' : undefined}
                  onClick={() => field.onChange(t.value)}
                  className={cn(
                    'text-left rounded-xl border-2 p-3.5 transition-all duration-200 cursor-pointer',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                    t.color
                  )}
                >
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                    {t.label}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.description}
                  </p>
                </button>
              ))}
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
                className="resize-none text-sm min-h-[80px]"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <Button type="button" className="w-full" onClick={validate}>
        Continue <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 2: Goal & Dates
// ---------------------------------------------------------------------------

function Step2({ form, onNext, onBack }: { form: any; onNext: () => void; onBack: () => void }) {
  const goalAmount = form.watch('goalAmount');
  const startDate = form.watch('startDate');
  const endDate = form.watch('endDate');

  const validate = async () => {
    const ok = await form.trigger(['goalAmount', 'startDate', 'endDate']);
    if (ok) onNext();
  };

  const durationDays =
    startDate && endDate
      ? Math.max(
          0,
          Math.ceil(
            (new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)
          )
        )
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold tracking-tight">Goal & timeline</h3>
        <p className="text-sm text-muted-foreground mt-0.5">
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
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="number"
                  min={1}
                  step={1000}
                  placeholder="50000"
                  className="h-10 pl-9 text-sm"
                  {...field}
                />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
            Goal preview
          </span>
          {form.watch('type') && (
            <span
              className={cn(
                'text-xs font-medium px-2 py-0.5 rounded-full',
                TYPE_BADGE_STYLES[form.watch('type')]
              )}
            >
              {form.watch('type')}
            </span>
          )}
        </div>
        <div className="flex items-end justify-between mb-2">
          <span className="text-2xl font-bold text-slate-800 dark:text-slate-200 tabular-nums">
            {formatGoal(goalAmount || 0)}
          </span>
          <span className="text-xs text-slate-400">goal</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
          <div className="h-full w-0 rounded-full bg-primary" />
        </div>
        <div className="flex justify-between mt-1.5">
          <span className="text-xs text-slate-400">$0 raised</span>
          <span className="text-xs text-slate-400">0%</span>
        </div>
        {durationDays !== null && (
          <p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
            <CalendarDays className="h-3 w-3" /> {durationDays} day{durationDays !== 1 ? 's' : ''}{' '}
            campaign
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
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
                  className="h-10 text-sm"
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
                  className="h-10 text-sm"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="outline" className="flex-1" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button type="button" className="flex-1" onClick={validate}>
          Continue <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 3: Settings
// ---------------------------------------------------------------------------

function Step3({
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
      <div>
        <h3 className="text-lg font-semibold tracking-tight">Settings</h3>
        <p className="text-sm text-muted-foreground mt-0.5">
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
                <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="annual-fund-2026"
                  className="h-10 pl-9 text-sm font-mono"
                  {...field}
                />
              </div>
            </FormControl>
            <FormDescription className="text-xs">
              Public URL: /c/
              <span className="font-mono font-medium text-foreground">
                {field.value || 'your-slug'}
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
                <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="url"
                  placeholder="https://images.unsplash.com/…"
                  className="h-10 pl-9 text-sm"
                  {...field}
                />
              </div>
            </FormControl>
            <FormMessage />

            {field.value && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-2 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 aspect-video bg-slate-100 dark:bg-slate-800 relative"
              >
                <Image src={field.value} alt="Campaign cover" fill className="object-cover" />
              </motion.div>
            )}
          </FormItem>
        )}
      />

      {!stripeReady && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30 px-4 py-3">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
            Stripe is not set up yet
          </p>
          <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
            Save as draft now, then launch after connecting Stripe in{' '}
            <span className="font-semibold">Settings &gt; Payments</span>.
          </p>
        </div>
      )}

      <FormField
        control={form.control}
        name="status"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Launch status <span className="text-red-500">*</span>
            </FormLabel>
            <div className="grid grid-cols-2 gap-2.5 mt-1">
              {[
                {
                  value: 'draft',
                  label: 'Save as Draft',
                  description: 'Keep private until ready',
                  icon: FileText,
                  style:
                    'border-slate-200 dark:border-slate-700 hover:border-slate-400 data-[selected]:border-slate-500 data-[selected]:bg-slate-50 dark:data-[selected]:bg-slate-800/50',
                },
                {
                  value: 'active',
                  label: 'Launch Now',
                  description: stripeReady ? 'Go live immediately' : 'Set up Stripe first',
                  icon: Rocket,
                  disabled: !stripeReady,
                  style:
                    'border-emerald-200 dark:border-emerald-800 hover:border-emerald-400 data-[selected]:border-emerald-500 data-[selected]:bg-emerald-50 dark:data-[selected]:bg-emerald-950/30',
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const isDisabled = 'disabled' in opt && opt.disabled;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isDisabled}
                    data-selected={field.value === opt.value ? '' : undefined}
                    onClick={() => {
                      if (!isDisabled) field.onChange(opt.value);
                    }}
                    className={cn(
                      'text-left rounded-xl border-2 p-3.5 transition-all duration-200',
                      'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                      isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                      opt.style
                    )}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className="h-4 w-4 text-slate-600 dark:text-slate-400" />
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
        <Button type="button" variant="outline" className="flex-1" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button type="button" className="flex-1" onClick={validate}>
          Review <ChevronRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4: Review & Launch
// ---------------------------------------------------------------------------

function Step4({
  form,
  onBack,
  isSubmitting,
  isEditing,
}: {
  form: any;
  onBack: () => void;
  isSubmitting: boolean;
  isEditing: boolean;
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
    <div className="flex items-start gap-3 py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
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
      <div>
        <h3 className="text-lg font-semibold tracking-tight">
          {isEditing ? 'Review changes' : 'Review & launch'}
        </h3>
        <p className="text-sm text-muted-foreground mt-0.5">
          {isEditing
            ? 'Confirm your changes before saving.'
            : 'Confirm your campaign details before creating.'}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div
          className="h-24 bg-gradient-to-r from-primary/20 to-primary/5 relative overflow-hidden"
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
          <div className="absolute inset-0 bg-black/20" />
          <div className="absolute bottom-3 left-4 flex items-center gap-2">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white bg-black/40 backdrop-blur-sm">
              {v.type}
            </span>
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

        <div className="p-4 space-y-0">
          <Row icon={Sparkles} label="Campaign name" value={v.name} />
          <Row icon={DollarSign} label="Fundraising goal" value={formatGoal(v.goalAmount)} />
          <Row icon={CalendarDays} label="Start date" value={v.startDate} />
          {v.endDate && <Row icon={CalendarDays} label="End date" value={v.endDate} />}
          <Row icon={Link2} label="Public slug" value={v.slug} />
          {v.description && <Row icon={FileText} label="Description" value={v.description} />}
        </div>
      </div>

      <div className="flex gap-3">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onBack}
          disabled={isSubmitting}
        >
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button
          type="submit"
          className={cn(
            'flex-1',
            !isEditing && isActive && 'bg-emerald-600 hover:bg-emerald-700 text-white'
          )}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <AgentDots size="sm" />
          ) : isEditing ? (
            <CheckCircle2 className="mr-2 h-4 w-4" />
          ) : isActive ? (
            <Rocket className="mr-2 h-4 w-4" />
          ) : (
            <CheckCircle2 className="mr-2 h-4 w-4" />
          )}
          {isEditing ? 'Save changes' : isActive ? 'Launch campaign' : 'Save as draft'}
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main wizard
// ---------------------------------------------------------------------------

interface AddCampaignSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (values: any) => void;
  campaign?: Campaign;
}

export function AddCampaignSheet({ open, onClose, onSuccess, campaign }: AddCampaignSheetProps) {
  const today = new Date().toISOString().split('T')[0]!;
  const [step, setStep] = useState(1);
  const { create, update } = useCampaignMutations();
  const { data: connectAccount } = useConnectAccountQuery();
  const stripeReady = !!connectAccount?.chargesEnabled;
  const isEditing = !!campaign;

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

  useEffect(() => {
    if (open && campaign) {
      form.reset({
        name: campaign.name,
        type: (campaign.type as CampaignFormValues['type']) ?? 'Annual',
        description: campaign.description ?? '',
        goalAmount: campaign.goalAmount,
        startDate: toDateString(campaign.startDate) || today,
        endDate: toDateString(campaign.endDate),
        slug: campaign.slug,
        imageUrl: campaign.imageUrl ?? '',
        status: campaign.status,
      });
    } else if (open && !campaign) {
      form.reset({
        name: '',
        type: 'Annual',
        description: '',
        goalAmount: '' as unknown as number,
        startDate: today,
        endDate: '',
        slug: '',
        imageUrl: '',
        status: 'draft',
      });
    }
  }, [open, campaign, form, today]);

  const { isSubmitting } = form.formState;

  const handleClose = () => {
    form.reset({ startDate: today, type: 'Annual', status: 'draft' });
    setStep(1);
    onClose();
  };

  const handleSubmit = form.handleSubmit(
    async (values) => {
      try {
        const payload = {
          name: values.name,
          description: values.description || undefined,
          type: values.type,
          goal_amount: values.goalAmount,
          start_date: values.startDate,
          end_date: values.endDate || undefined,
          image_url: values.imageUrl || undefined,
          status: values.status,
        };

        if (isEditing) {
          await update.mutateAsync({ id: campaign.id, data: { ...payload, slug: values.slug } });
          toast.success(`Campaign "${values.name}" updated`);
        } else {
          await create.mutateAsync(payload);
          toast.success(
            `Campaign "${values.name}" ${values.status === 'active' ? 'launched' : 'saved as draft'}`,
            {
              description:
                values.status === 'active'
                  ? 'Your campaign is now live and accepting donations.'
                  : 'You can launch it from the campaigns page when ready.',
            }
          );
        }
        onSuccess?.(values);
        handleClose();
      } catch (err: any) {
        toast.error(err?.message || 'Failed to save campaign. Please try again.');
      }
    },
    (errors) => {
      const firstError = Object.entries(errors)[0];
      if (firstError) {
        const [field, error] = firstError;
        toast.error(`Validation error: ${error?.message || field}`);
        if (['name', 'type', 'description'].includes(field)) setStep(1);
        else if (['goalAmount', 'startDate', 'endDate'].includes(field)) setStep(2);
        else if (['slug', 'imageUrl', 'status'].includes(field)) setStep(3);
      }
    }
  );

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="sm:max-w-[540px] p-0 gap-0 overflow-hidden rounded-2xl">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="text-base font-semibold">
            {isEditing ? 'Edit Campaign' : 'Create Campaign'}
          </DialogTitle>
          <div className="flex justify-center mt-4">
            <WizardSteps current={step} />
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <Form {...form}>
            <div className="px-6 py-6 min-h-[420px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.18, ease: 'easeInOut' }}
                >
                  {step === 1 && <Step1 form={form} onNext={() => setStep(2)} />}
                  {step === 2 && (
                    <Step2 form={form} onNext={() => setStep(3)} onBack={() => setStep(1)} />
                  )}
                  {step === 3 && (
                    <Step3
                      form={form}
                      onNext={() => setStep(4)}
                      onBack={() => setStep(2)}
                      stripeReady={stripeReady}
                    />
                  )}
                  {step === 4 && (
                    <Step4
                      form={form}
                      onBack={() => setStep(3)}
                      isSubmitting={isSubmitting || create.isPending || update.isPending}
                      isEditing={isEditing}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </Form>
        </form>

        <div className="px-6 pb-4 text-center">
          <p className="text-xs text-slate-400 dark:text-slate-600">
            Step {step} of {STEPS.length}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
