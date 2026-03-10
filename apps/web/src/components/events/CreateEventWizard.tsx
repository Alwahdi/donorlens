'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  MapPin,
  Ticket,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Globe,
  Building2,
  Sparkles,
  X,
  Plus,
  Trash2,
  ImageIcon,
  Link2,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { DatePicker } from '@dl/ui/components/ui/date-picker';
import { Textarea } from '@dl/ui/components/ui/textarea';
import { SmartInput } from '@/components/ui/smart-input';
import { recordFieldValues } from '@/hooks/useFieldHistory';
import { ContentAssistButton } from '@/components/content-assist';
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
import { useEventMutations } from '@dl/api';
import { toast } from 'sonner';

// ── Helpers ──────────────────────────────────────────────────────────────────

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 100);
}

// ── Steps ────────────────────────────────────────────────────────────────────

const STEPS = [
  { id: 1, label: 'Basics', icon: Sparkles },
  { id: 2, label: 'Date & Venue', icon: Calendar },
  { id: 3, label: 'Tickets', icon: Ticket },
  { id: 4, label: 'Review', icon: CheckCircle2 },
] as const;

// ── Schema ───────────────────────────────────────────────────────────────────

const ticketSchema = z.object({
  name: z.string().min(1, 'Ticket name required'),
  price: z.coerce.number().min(0).default(0),
  capacity: z.coerce.number().int().positive().optional().or(z.literal('')),
});

const eventSchema = z.object({
  name: z.string().min(1, 'Event name is required').max(255),
  type: z.enum(['gala', 'auction', 'walk_run', 'virtual', 'conference', 'other']),
  description: z.string().optional(),
  coverImageUrl: z.string().url().optional().or(z.literal('')),
  startDate: z.string().min(1, 'Start date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  endDate: z.string().optional(),
  endTime: z.string().optional(),
  isVirtual: z.boolean().default(false),
  venueName: z.string().optional(),
  venueAddress: z.string().optional(),
  virtualUrl: z.string().url().optional().or(z.literal('')),
  capacity: z.coerce.number().int().positive().optional().or(z.literal('')),
  registrationRequired: z.boolean().default(true),
  registrationDeadline: z.string().optional(),
  campaignId: z.string().optional(),
  tickets: z.array(ticketSchema).min(1, 'At least one ticket tier is required'),
});

type EventFormValues = z.infer<typeof eventSchema>;

// ── Event type config ────────────────────────────────────────────────────────

const EVENT_TYPES: {
  value: EventFormValues['type'];
  label: string;
  description: string;
  selectedClass: string;
  baseClass: string;
}[] = [
  {
    value: 'gala',
    label: 'Gala / Dinner',
    description: 'Formal fundraising event',
    baseClass:
      'border-slate-200 dark:border-slate-700 hover:border-violet-300 dark:hover:border-violet-700',
    selectedClass: 'border-violet-500 bg-violet-50 dark:bg-violet-950/30 dark:border-violet-500',
  },
  {
    value: 'auction',
    label: 'Auction',
    description: 'Live or silent auction',
    baseClass:
      'border-slate-200 dark:border-slate-700 hover:border-amber-300 dark:hover:border-amber-700',
    selectedClass: 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-500',
  },
  {
    value: 'walk_run',
    label: 'Walk / Run',
    description: 'Physical fundraising activity',
    baseClass:
      'border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700',
    selectedClass:
      'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-500',
  },
  {
    value: 'virtual',
    label: 'Virtual',
    description: 'Online-only event',
    baseClass:
      'border-slate-200 dark:border-slate-700 hover:border-sky-300 dark:hover:border-sky-700',
    selectedClass: 'border-sky-500 bg-sky-50 dark:bg-sky-950/30 dark:border-sky-500',
  },
  {
    value: 'conference',
    label: 'Conference',
    description: 'Multi-session event',
    baseClass:
      'border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700',
    selectedClass: 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30 dark:border-indigo-500',
  },
  {
    value: 'other',
    label: 'Other',
    description: 'Custom event type',
    baseClass: 'border-slate-200 dark:border-slate-700 hover:border-slate-400',
    selectedClass: 'border-slate-500 bg-slate-50 dark:bg-slate-800/60 dark:border-slate-500',
  },
];

const TYPE_BADGE: Record<string, string> = {
  gala: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
  auction: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  walk_run: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  virtual: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
  conference: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  other: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

// ── StepIndicator ────────────────────────────────────────────────────────────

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
              <div className="hidden sm:block text-center">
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

// ── Step 1: Basics ───────────────────────────────────────────────────────────

function StepBasics({ form, onNext }: { form: any; onNext: () => void }) {
  const validate = async () => {
    const ok = await form.trigger(['name', 'type', 'description', 'coverImageUrl']);
    if (ok) onNext();
  };
  const coverImageUrl = form.watch('coverImageUrl');

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Event basics</h2>
        <p className="text-slate-500 dark:text-slate-400">Name your event and choose its type.</p>
      </div>

      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Event name <span className="text-red-500">*</span>
            </FormLabel>
            <FormControl>
              <Input placeholder="Annual Gala 2026" autoFocus className="h-11" {...field} />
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
              Event type <span className="text-red-500">*</span>
            </FormLabel>
            <div className="grid grid-cols-3 gap-2 mt-1">
              {EVENT_TYPES.map((t) => {
                const selected = field.value === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => field.onChange(t.value)}
                    className={cn(
                      'text-left rounded-xl border-2 p-3 transition-all duration-200 cursor-pointer',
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
            <div className="flex items-center justify-between">
              <FormLabel>Description</FormLabel>
              <ContentAssistButton
                recipeId="event-description"
                context={{
                  name: form.getValues('name'),
                  type: form.getValues('type'),
                }}
                onAccept={(text) => form.setValue('description', text)}
                disabled={!form.getValues('name')}
              />
            </div>
            <FormControl>
              <Textarea
                placeholder="Describe your event…"
                className="resize-none min-h-[80px]"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="coverImageUrl"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Cover image URL</FormLabel>
            <FormControl>
              <div className="relative">
                <ImageIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input type="url" placeholder="https://…" className="h-11 pl-10" {...field} />
              </div>
            </FormControl>
            <FormMessage />
            {coverImageUrl && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-2 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-video bg-slate-100 dark:bg-slate-800 relative"
              >
                <Image src={coverImageUrl} alt="Event cover" fill className="object-cover" />
              </motion.div>
            )}
          </FormItem>
        )}
      />

      <Button type="button" className="w-full h-11" onClick={validate}>
        Continue <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </div>
  );
}

// ── Step 2: Date & Venue ─────────────────────────────────────────────────────

function StepDateVenue({
  form,
  onNext,
  onBack,
}: {
  form: any;
  onNext: () => void;
  onBack: () => void;
}) {
  const isVirtual = form.watch('isVirtual');

  const validate = async () => {
    const fields: string[] = ['startDate', 'startTime', 'endDate', 'endTime'];
    if (isVirtual) fields.push('virtualUrl');
    else {
      fields.push('venueName');
      fields.push('venueAddress');
    }
    const ok = await form.trigger(fields);
    if (ok) onNext();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Date & venue</h2>
        <p className="text-slate-500 dark:text-slate-400">
          When and where is your event happening?
        </p>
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
          name="startTime"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Start time <span className="text-red-500">*</span>
              </FormLabel>
              <FormControl>
                <Input type="time" className="h-11" {...field} />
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
        <FormField
          control={form.control}
          name="endTime"
          render={({ field }) => (
            <FormItem>
              <FormLabel>End time</FormLabel>
              <FormControl>
                <Input type="time" className="h-11" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Virtual / In-person toggle */}
      <FormField
        control={form.control}
        name="isVirtual"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Venue type</FormLabel>
            <div className="grid grid-cols-2 gap-3 mt-1">
              {[
                {
                  value: false,
                  label: 'In Person',
                  description: 'Physical location',
                  icon: Building2,
                  selectedClass:
                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-500',
                  baseClass: 'border-slate-200 dark:border-slate-700 hover:border-emerald-400',
                },
                {
                  value: true,
                  label: 'Virtual',
                  description: 'Online event',
                  icon: Globe,
                  selectedClass: 'border-sky-500 bg-sky-50 dark:bg-sky-950/30 dark:border-sky-500',
                  baseClass: 'border-slate-200 dark:border-slate-700 hover:border-sky-400',
                },
              ].map((opt) => {
                const selected = field.value === opt.value;
                const Icon = opt.icon;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => field.onChange(opt.value)}
                    className={cn(
                      'text-left rounded-xl border-2 p-4 transition-all duration-200 cursor-pointer',
                      'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                      selected ? opt.selectedClass : opt.baseClass
                    )}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className="h-4 w-4 text-slate-500" />
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {opt.label}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{opt.description}</p>
                  </button>
                );
              })}
            </div>
          </FormItem>
        )}
      />

      {/* Conditional fields */}
      {isVirtual ? (
        <FormField
          control={form.control}
          name="virtualUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Virtual event URL</FormLabel>
              <FormControl>
                <div className="relative">
                  <Link2 className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="url"
                    placeholder="https://zoom.us/j/…"
                    className="h-11 pl-10"
                    {...field}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : (
        <>
          <FormField
            control={form.control}
            name="venueName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Venue name</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <SmartInput
                      fieldKey="event:venueName"
                      placeholder="Grand Ballroom"
                      className="h-11 pl-10"
                      onSuggestionSelect={(v) => field.onChange(v)}
                      {...field}
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="venueAddress"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Venue address</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="123 Main St, City, State 12345"
                    className="resize-none min-h-[70px]"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </>
      )}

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

// ── Step 3: Tickets ──────────────────────────────────────────────────────────

function StepTickets({
  form,
  onNext,
  onBack,
}: {
  form: any;
  onNext: () => void;
  onBack: () => void;
}) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'tickets' });

  const validate = async () => {
    const ok = await form.trigger(['tickets']);
    if (ok) onNext();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Ticket tiers</h2>
        <p className="text-slate-500 dark:text-slate-400">
          Define ticket types and pricing for your event.
        </p>
      </div>

      <div className="space-y-3">
        {fields.map((field, index) => (
          <div
            key={field.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Tier {index + 1}
              </span>
              {fields.length > 1 && (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="text-slate-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-1">
                <FormField
                  control={form.control}
                  name={`tickets.${index}.name`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Name</FormLabel>
                      <FormControl>
                        <Input placeholder="General Admission" className="h-9" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div>
                <FormField
                  control={form.control}
                  name={`tickets.${index}.price`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Price ($)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          step={5}
                          placeholder="0"
                          className="h-9"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div>
                <FormField
                  control={form.control}
                  name={`tickets.${index}.capacity`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Capacity</FormLabel>
                      <FormControl>
                        <Input type="number" min={1} placeholder="∞" className="h-9" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => append({ name: '', price: 0, capacity: '' as any })}
        className="w-full rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 p-3 text-sm text-slate-400 hover:border-primary hover:text-primary transition-all duration-200 flex items-center justify-center gap-2"
      >
        <Plus className="h-4 w-4" /> Add tier
      </button>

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

// ── Step 4: Review ───────────────────────────────────────────────────────────

function StepReview({
  form,
  onBack,
  isSubmitting,
}: {
  form: any;
  onBack: () => void;
  isSubmitting: boolean;
}) {
  const v = form.getValues() as EventFormValues;
  const typeCfg = EVENT_TYPES.find((t) => t.value === v.type);

  const Row = ({ label, value }: { label: string; value: string }) => (
    <div className="flex items-start justify-between py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
      <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 mr-4">{label}</span>
      <span className="text-sm font-medium text-slate-800 dark:text-slate-200 text-right">
        {value || '—'}
      </span>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Review & create</h2>
        <p className="text-slate-500 dark:text-slate-400">
          Confirm your event details before creating.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
        {/* Hero */}
        <div
          className="h-24 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent relative overflow-hidden"
          style={
            v.coverImageUrl
              ? {
                  backgroundImage: `url(${v.coverImageUrl})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }
              : {}
          }
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          <div className="absolute bottom-3 left-4 flex items-center gap-2">
            {v.type && (
              <span
                className={cn(
                  'text-xs font-semibold px-2 py-0.5 rounded-full backdrop-blur-sm',
                  TYPE_BADGE[v.type] || 'bg-slate-100 text-slate-700'
                )}
              >
                {typeCfg?.label ?? v.type}
              </span>
            )}
          </div>
        </div>

        <div className="p-5">
          <Row label="Event name" value={v.name} />
          <Row
            label="Date"
            value={`${v.startDate} ${v.startTime}${v.endDate ? ` → ${v.endDate} ${v.endTime ?? ''}` : ''}`}
          />
          <Row
            label="Location"
            value={v.isVirtual ? v.virtualUrl || 'Virtual' : v.venueName || 'TBD'}
          />
          {v.venueAddress && !v.isVirtual && <Row label="Address" value={v.venueAddress} />}
          {v.description && <Row label="Description" value={v.description} />}
        </div>

        {/* Tickets */}
        {v.tickets.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Tickets
            </p>
            <div className="space-y-2">
              {v.tickets.map((t, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">{t.name}</span>
                  <div className="flex items-center gap-3 text-slate-500 text-xs">
                    {t.capacity ? <span>{t.capacity} cap</span> : null}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {t.price === 0 ? 'Free' : `$${Number(t.price).toFixed(2)}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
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
        <Button type="submit" className="flex-1 h-11" disabled={isSubmitting}>
          {isSubmitting ? <AgentDots size="sm" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
          Create Event
        </Button>
      </div>
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────

export function CreateEventWizard() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const { create, createTicket } = useEventMutations();

  const today = new Date().toISOString().split('T')[0]!;

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      name: '',
      type: 'gala',
      description: '',
      coverImageUrl: '',
      startDate: today,
      startTime: '18:00',
      endDate: '',
      endTime: '',
      isVirtual: false,
      venueName: '',
      venueAddress: '',
      virtualUrl: '',
      capacity: '' as any,
      registrationRequired: true,
      registrationDeadline: '',
      campaignId: '',
      tickets: [{ name: 'General Admission', price: 0, capacity: '' as any }],
    },
  });

  const { isSubmitting } = form.formState;

  const handleSubmit = form.handleSubmit(async (values) => {
    const startDatetime = `${values.startDate}T${values.startTime}:00`;
    const endDatetime =
      values.endDate && values.endTime
        ? `${values.endDate}T${values.endTime}:00`
        : values.endDate
          ? `${values.endDate}T23:59:00`
          : undefined;

    const event = await create.mutateAsync({
      name: values.name,
      description: values.description || undefined,
      type: values.type,
      status: 'draft',
      is_virtual: values.isVirtual,
      venue_name: values.isVirtual ? undefined : values.venueName || undefined,
      venue_address: values.isVirtual ? undefined : values.venueAddress || undefined,
      virtual_url: values.isVirtual ? values.virtualUrl || undefined : undefined,
      start_date: startDatetime,
      end_date: endDatetime,
      capacity: values.capacity ? Number(values.capacity) : undefined,
      cover_image_url: values.coverImageUrl || undefined,
      registration_required: values.registrationRequired,
      registration_deadline: values.registrationDeadline || undefined,
      campaign_id: values.campaignId || undefined,
    });

    // Create ticket tiers
    await Promise.all(
      values.tickets.map((t) =>
        createTicket.mutateAsync({
          eventId: event.id,
          data: {
            name: t.name,
            price: Number(t.price) || 0,
            capacity: t.capacity ? Number(t.capacity) : undefined,
          },
        })
      )
    );

    recordFieldValues({
      'event:venueName': values.venueName,
    });

    toast.success(`Event "${values.name}" created`, {
      description: 'Add it to a campaign or publish when ready.',
    });
    router.push('/dashboard/events');
  });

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
                  <StepDateVenue form={form} onNext={() => setStep(3)} onBack={() => setStep(1)} />
                )}
                {step === 3 && (
                  <StepTickets form={form} onNext={() => setStep(4)} onBack={() => setStep(2)} />
                )}
                {step === 4 && (
                  <StepReview
                    form={form}
                    onBack={() => setStep(3)}
                    isSubmitting={isSubmitting || create.isPending || createTicket.isPending}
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
          onClick={() => router.push('/dashboard/events')}
          className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 flex items-center gap-1.5 transition-colors"
        >
          <X className="h-3 w-3" /> Cancel
        </button>
      </div>
    </div>
  );
}
