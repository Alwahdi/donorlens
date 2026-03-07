'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useDebounce } from 'use-debounce';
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
  Check,
  Loader2,
  Mail,
  Phone,
  X,
  SendHorizonal,
  Plus,
} from 'lucide-react';
import { useInvitationMutations, useDonorListQuery } from '@dl/api';
import type { EventTicket, Donor } from '@dl/api';

interface SendInvitationsSheetProps {
  open: boolean;
  onClose: () => void;
  eventId: string;
  tickets: EventTicket[];
  existingInvitationEmails: string[];
}

interface SelectedRecipient {
  type: 'contact' | 'manual';
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  contactId?: string;
}

export function SendInvitationsSheet({
  open,
  onClose,
  eventId,
  tickets,
  existingInvitationEmails,
}: SendInvitationsSheetProps) {
  const { send } = useInvitationMutations();
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebounce(search, 300);
  const [manualEmail, setManualEmail] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [ticketId, setTicketId] = useState<string>('');
  const [selected, setSelected] = useState<SelectedRecipient[]>([]);

  const { data: contacts = [], isLoading: searchLoading } = useDonorListQuery(
    debouncedSearch.length >= 2 ? { search: debouncedSearch, limit: 10 } : {}
  );

  const filteredContacts = useMemo(() => {
    if (debouncedSearch.length < 2) return [];
    return contacts;
  }, [contacts, debouncedSearch]);

  useEffect(() => {
    if (open) {
      setSearch('');
      setManualEmail('');
      setCustomMessage('');
      setTicketId('');
      setSelected([]);
    }
  }, [open]);

  const isAlreadyInvited = useCallback(
    (email: string | null) =>
      email ? existingInvitationEmails.includes(email.toLowerCase()) : false,
    [existingInvitationEmails]
  );

  const isAlreadySelected = useCallback(
    (email: string) => selected.some((s) => s.email.toLowerCase() === email.toLowerCase()),
    [selected]
  );

  const addContact = (contact: Donor) => {
    if (!contact.email || isAlreadySelected(contact.email) || isAlreadyInvited(contact.email)) return;
    setSelected((prev) => [
      ...prev,
      {
        type: 'contact',
        id: contact.id,
        email: contact.email!,
        firstName: contact.firstName ?? undefined,
        lastName: contact.lastName ?? undefined,
        contactId: contact.id,
      },
    ]);
    setSearch('');
  };

  const addManualEmail = () => {
    const email = manualEmail.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Enter a valid email address');
      return;
    }
    if (isAlreadySelected(email) || isAlreadyInvited(email)) {
      toast.error('This email has already been added or invited');
      return;
    }
    setSelected((prev) => [
      ...prev,
      { type: 'manual', id: `manual-${email}`, email },
    ]);
    setManualEmail('');
  };

  const removeRecipient = (id: string) => {
    setSelected((prev) => prev.filter((s) => s.id !== id));
  };

  const handleManualKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addManualEmail();
    }
  };

  const handleSend = async () => {
    console.log('[SendInvitations] handleSend called, selected:', selected.length, selected);
    if (selected.length === 0) {
      console.log('[SendInvitations] No recipients selected, aborting');
      return;
    }

    const contactRecipients = selected.filter((s) => s.type === 'contact');
    const manualRecipients = selected.filter((s) => s.type === 'manual');

    try {
      const payload = {
        eventId,
        data: {
          contact_ids: contactRecipients.length > 0 ? contactRecipients.map((s) => s.contactId!) : undefined,
          emails:
            manualRecipients.length > 0
              ? manualRecipients.map((s) => ({
                  email: s.email,
                  first_name: s.firstName,
                  last_name: s.lastName,
                }))
              : undefined,
          custom_message: customMessage.trim() || undefined,
          ticket_id: ticketId || undefined,
        },
      };
      console.log('[SendInvitations] Calling API with payload:', JSON.stringify(payload));
      const result = await send.mutateAsync(payload);
      console.log('[SendInvitations] API response:', result);
      toast.success(`${selected.length} invitation${selected.length !== 1 ? 's' : ''} sent`);
      onClose();
    } catch (err) {
      console.error('[SendInvitations] Error:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to send invitations');
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex flex-col p-0 sm:max-w-md gap-0">
        <SheetHeader className="shrink-0 border-b border-border/60 px-6 py-4">
          <SheetTitle className="text-[15px] font-semibold">Send Invitations</SheetTitle>
          <SheetDescription className="text-[12px]">
            Invite contacts or add emails to send event invitations
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1 min-h-0">
          <div className="space-y-5 px-6 py-5">
            {/* Custom Message */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                Personal Message (optional)
              </label>
              <Textarea
                placeholder="Add a personal note to include in the invitation..."
                className="min-h-[70px] resize-none text-[13px]"
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
              />
            </div>

            {/* Ticket Assignment */}
            {tickets.length > 0 && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                  Pre-assign Ticket (optional)
                </label>
                <Select value={ticketId} onValueChange={setTicketId}>
                  <SelectTrigger className="h-8 text-[13px]">
                    <SelectValue placeholder="No ticket pre-assigned" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No ticket pre-assigned</SelectItem>
                    {tickets.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name} {t.price > 0 ? `— $${t.price}` : '— Free'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Selected Recipients */}
            {selected.length > 0 && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                  Recipients ({selected.length})
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {selected.map((r) => (
                    <span
                      key={r.id}
                      className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary border border-primary/20 px-2.5 py-1 text-[11px] font-medium"
                    >
                      {r.firstName && r.lastName
                        ? `${r.firstName} ${r.lastName}`
                        : r.email}
                      <button
                        type="button"
                        onClick={() => removeRecipient(r.id)}
                        className="ml-0.5 rounded-full hover:bg-primary/20 p-0.5 transition-colors"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Contact Search */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                Search Contacts
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search contacts by name or email..."
                  className="h-9 pl-9 text-[13px]"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {debouncedSearch.length >= 2 && (
                <div className="mt-2 rounded-lg border border-border/60 overflow-hidden">
                  {searchLoading ? (
                    <div className="flex items-center justify-center py-6">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    </div>
                  ) : filteredContacts.length > 0 ? (
                    <div className="max-h-[200px] overflow-y-auto">
                      {filteredContacts.map((contact) => {
                        const invited = isAlreadyInvited(contact.email);
                        const alreadySelected = contact.email ? isAlreadySelected(contact.email) : false;
                        const disabled = invited || alreadySelected || !contact.email;

                        return (
                          <button
                            key={contact.id}
                            type="button"
                            disabled={disabled}
                            onClick={() => addContact(contact)}
                            className={cn(
                              'w-full flex items-center gap-3 px-3 py-2 text-left transition-colors border-b border-border/40 last:border-0',
                              disabled
                                ? 'opacity-50 cursor-not-allowed'
                                : 'hover:bg-muted/60 cursor-pointer'
                            )}
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-[12px] font-medium">
                              {(contact.firstName?.[0] ?? '').toUpperCase()}
                              {(contact.lastName?.[0] ?? '').toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-[13px] font-medium truncate">
                                  {contact.firstName} {contact.lastName}
                                </p>
                                {invited && (
                                  <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-medium text-amber-600 bg-amber-500/10 px-1.5 py-0.5 rounded-full border border-amber-500/20">
                                    Already Invited
                                  </span>
                                )}
                                {alreadySelected && !invited && (
                                  <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded-full">
                                    <Check className="h-2.5 w-2.5" />
                                    Added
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
                            {!disabled && (
                              <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-6 text-center">
                      <p className="text-[12px] text-muted-foreground">
                        No contacts found for &ldquo;{debouncedSearch}&rdquo;
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Manual Email Entry */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                Add Email Manually
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="email"
                    placeholder="name@example.com"
                    className="h-9 pl-9 text-[13px]"
                    value={manualEmail}
                    onChange={(e) => setManualEmail(e.target.value)}
                    onKeyDown={handleManualKeyDown}
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addManualEmail}
                  disabled={!manualEmail.trim()}
                  className="h-9 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Type an email and press Enter to add
              </p>
            </div>
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-end gap-2 border-t border-border/60 px-6 py-4">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={selected.length === 0 || send.isPending}
            onClick={handleSend}
            className="gap-1.5"
          >
            {send.isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <SendHorizonal className="h-3.5 w-3.5" />
                Send {selected.length > 0 ? `${selected.length} ` : ''}Invitation{selected.length !== 1 ? 's' : ''}
              </>
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
