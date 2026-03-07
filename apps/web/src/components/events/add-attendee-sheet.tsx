'use client';

import { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useDebounce } from 'use-debounce';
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
import { Button } from '@dl/ui/components/ui/button';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@dl/ui/components/ui/sheet';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import {
  Search,
  UserPlus,
  Check,
  Loader2,
  User,
  Mail,
  Phone,
  ArrowLeft,
} from 'lucide-react';
import { useEventMutations, useDonorListQuery } from '@dl/api';
import type { EventTicket, Donor } from '@dl/api';

// ── Schema ───────────────────────────────────────────────────────────────────

const attendeeFormSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email'),
  phone: z.string().optional(),
  ticketId: z.string().optional(),
  notes: z.string().optional(),
});

type AttendeeFormValues = z.infer<typeof attendeeFormSchema>;

// ── Component ────────────────────────────────────────────────────────────────

interface AddAttendeeSheetProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  tickets: EventTicket[];
  existingAttendeeEmails?: string[];
}

export function AddAttendeeSheet({
  open,
  onClose,
  eventId,
  tickets,
  existingAttendeeEmails = [],
}: AddAttendeeSheetProps) {
  const { registerAttendee } = useEventMutations();
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebounce(search, 300);
  const [mode, setMode] = useState<'search' | 'form'>('search');
  const [selectedContact, setSelectedContact] = useState<Donor | null>(null);
  const [registering, setRegistering] = useState<string | null>(null);

  const { data: contacts = [], isLoading: searchLoading } = useDonorListQuery(
    debouncedSearch.length >= 2 ? { search: debouncedSearch, limit: 10 } : {}
  );

  const filteredContacts = useMemo(() => {
    if (debouncedSearch.length < 2) return [];
    return contacts;
  }, [contacts, debouncedSearch]);

  const form = useForm<AttendeeFormValues>({
    resolver: zodResolver(attendeeFormSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      ticketId: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (open) {
      setSearch('');
      setMode('search');
      setSelectedContact(null);
      setRegistering(null);
      form.reset();
    }
  }, [open, form]);

  const isAlreadyRegistered = (email: string | null) =>
    email ? existingAttendeeEmails.includes(email.toLowerCase()) : false;

  const handleRegisterContact = async (contact: Donor, ticketId?: string) => {
    if (!contact.email) {
      toast.error('Contact has no email address');
      return;
    }
    setRegistering(contact.id);
    try {
      await registerAttendee.mutateAsync({
        eventId,
        data: {
          first_name: contact.firstName ?? '',
          last_name: contact.lastName ?? '',
          email: contact.email,
          phone: contact.phone ?? undefined,
          contact_id: contact.id,
          ticket_id: ticketId || undefined,
        },
      });
      toast.success(`${contact.firstName} ${contact.lastName} registered`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to register');
    } finally {
      setRegistering(null);
    }
  };

  const handleSubmitNew = form.handleSubmit(async (values) => {
    try {
      await registerAttendee.mutateAsync({
        eventId,
        data: {
          first_name: values.firstName,
          last_name: values.lastName,
          email: values.email,
          phone: values.phone || undefined,
          ticket_id: values.ticketId || undefined,
          notes: values.notes || undefined,
        },
      });
      toast.success(`${values.firstName} ${values.lastName} registered`);
      form.reset();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to register');
    }
  });

  const goToNewForm = (prefill?: { firstName?: string; lastName?: string; email?: string }) => {
    setMode('form');
    if (prefill) {
      form.reset({
        firstName: prefill.firstName ?? '',
        lastName: prefill.lastName ?? '',
        email: prefill.email ?? '',
        phone: '',
        ticketId: '',
        notes: '',
      });
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex flex-col p-0 sm:max-w-md gap-0">
        <SheetHeader className="shrink-0 border-b border-border/60 px-6 py-4">
          <SheetTitle className="text-[15px] font-semibold">
            {mode === 'form' && (
              <button
                type="button"
                onClick={() => setMode('search')}
                className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors mr-2"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            )}
            {mode === 'search' ? 'Add Attendee' : selectedContact ? 'Confirm Registration' : 'New Attendee'}
          </SheetTitle>
          <SheetDescription className="text-[12px]">
            {mode === 'search'
              ? 'Search your contacts or register someone new'
              : 'Fill in the details below'}
          </SheetDescription>
        </SheetHeader>

        {mode === 'search' ? (
          <div className="flex flex-col flex-1 min-h-0">
            {/* Search input */}
            <div className="shrink-0 px-6 pt-4 pb-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search contacts by name or email..."
                  className="h-9 pl-9 text-[13px]"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  autoFocus
                />
              </div>
            </div>

            {/* Results */}
            <ScrollArea className="flex-1 min-h-0">
              <div className="px-6 pb-4">
                {debouncedSearch.length < 2 ? (
                  <div className="flex flex-col items-center gap-3 py-12 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                      <Search className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-[13px] font-medium">Search your contacts</p>
                      <p className="text-[12px] text-muted-foreground mt-1">
                        Type at least 2 characters to search
                      </p>
                    </div>
                  </div>
                ) : searchLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredContacts.length > 0 ? (
                  <div className="space-y-1 pt-2">
                    {filteredContacts.map((contact) => {
                      const already = isAlreadyRegistered(contact.email);
                      return (
                        <button
                          key={contact.id}
                          type="button"
                          disabled={already || registering === contact.id}
                          onClick={() => {
                            if (tickets.length > 0) {
                              setSelectedContact(contact);
                              goToNewForm({
                                firstName: contact.firstName ?? '',
                                lastName: contact.lastName ?? '',
                                email: contact.email ?? '',
                              });
                            } else {
                              handleRegisterContact(contact);
                            }
                          }}
                          className={cn(
                            'w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
                            already
                              ? 'opacity-50 cursor-not-allowed'
                              : 'hover:bg-muted/60 cursor-pointer'
                          )}
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-[13px] font-medium">
                            {(contact.firstName?.[0] ?? '').toUpperCase()}
                            {(contact.lastName?.[0] ?? '').toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-[13px] font-medium truncate">
                                {contact.firstName} {contact.lastName}
                              </p>
                              {already && (
                                <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded-full">
                                  <Check className="h-2.5 w-2.5" />
                                  Registered
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 mt-0.5">
                              {contact.email && (
                                <span className="flex items-center gap-1 text-[11px] text-muted-foreground truncate">
                                  <Mail className="h-3 w-3 shrink-0" />
                                  {contact.email}
                                </span>
                              )}
                              {contact.phone && (
                                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                  <Phone className="h-3 w-3 shrink-0" />
                                  {contact.phone}
                                </span>
                              )}
                            </div>
                          </div>
                          {registering === contact.id ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                          ) : !already ? (
                            <UserPlus className="h-4 w-4 shrink-0 text-muted-foreground" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3 py-12 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                      <User className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-[13px] font-medium">No contacts found</p>
                      <p className="text-[12px] text-muted-foreground mt-1">
                        No match for &ldquo;{debouncedSearch}&rdquo;
                      </p>
                    </div>
                  </div>
                )}

                {/* Register new — always visible when search has text */}
                {debouncedSearch.length >= 2 && (
                  <div className="border-t border-border/60 mt-3 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        const parts = debouncedSearch.trim().split(/\s+/);
                        const isEmail = debouncedSearch.includes('@');
                        goToNewForm({
                          firstName: isEmail ? '' : parts[0] ?? '',
                          lastName: isEmail ? '' : parts.slice(1).join(' ') ?? '',
                          email: isEmail ? debouncedSearch.trim() : '',
                        });
                      }}
                      className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-muted/60 transition-colors"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-border text-muted-foreground">
                        <UserPlus className="h-4 w-4" />
                      </div>
                      <div className="flex-1">
                        <p className="text-[13px] font-medium">Register new person</p>
                        <p className="text-[11px] text-muted-foreground">
                          Not in your contacts? Add them manually
                        </p>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        ) : (
          /* ── Manual / confirm form ── */
          <>
            <ScrollArea className="flex-1">
              <form id="attendee-form" onSubmit={handleSubmitNew} className="space-y-4 px-6 py-5">
                <Form {...form}>
                  {selectedContact && (
                    <div className="flex items-center gap-3 rounded-lg bg-muted/40 border border-border/60 px-3 py-2.5 mb-2">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-[12px] font-medium">
                        {(selectedContact.firstName?.[0] ?? '').toUpperCase()}
                        {(selectedContact.lastName?.[0] ?? '').toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium truncate">
                          {selectedContact.firstName} {selectedContact.lastName}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {selectedContact.email}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[12px]">First Name *</FormLabel>
                          <FormControl>
                            <Input placeholder="Sarah" className="h-8 text-[13px]" {...field} />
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
                            <Input placeholder="Johnson" className="h-8 text-[13px]" {...field} />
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
                        <FormLabel className="text-[12px]">Email *</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="sarah@example.com"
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
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[12px]">Phone</FormLabel>
                        <FormControl>
                          <Input placeholder="(555) 000-0000" className="h-8 text-[13px]" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  {tickets.length > 0 && (
                    <FormField
                      control={form.control}
                      name="ticketId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[12px]">Ticket</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="h-8 text-[13px]">
                                <SelectValue placeholder="Select a ticket (optional)" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {tickets.map((t) => (
                                <SelectItem key={t.id} value={t.id}>
                                  {t.name} {t.price > 0 ? `— $${t.price}` : '— Free'}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />
                  )}

                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[12px]">Notes</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Any additional notes..."
                            className="min-h-[80px] resize-none text-[13px]"
                            {...field}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </Form>
              </form>
            </ScrollArea>

            <div className="shrink-0 flex items-center justify-end gap-2 border-t border-border/60 px-6 py-4">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                form="attendee-form"
                size="sm"
                disabled={form.formState.isSubmitting || registerAttendee.isPending}
              >
                {form.formState.isSubmitting || registerAttendee.isPending ? 'Registering...' : 'Register'}
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
