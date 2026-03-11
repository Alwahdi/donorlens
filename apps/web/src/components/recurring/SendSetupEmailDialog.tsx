'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useRecurringDonationMutations } from '@dl/api';
import { Mail, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@dl/ui/components/ui/dialog';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';

interface SendSetupEmailDialogProps {
  open: boolean;
  subscriptionId: string;
  defaultEmail: string;
  onClose: () => void;
}

export function SendSetupEmailDialog({
  open,
  subscriptionId,
  defaultEmail,
  onClose,
}: SendSetupEmailDialogProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [name, setName] = useState('');
  const { sendSetupEmail } = useRecurringDonationMutations();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await sendSetupEmail.mutateAsync({
        id: subscriptionId,
        donorEmail: email,
        donorName: name || undefined,
      });
      toast.success('Setup email sent');
      onClose();
    } catch {
      toast.error('Failed to send setup email');
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Send Setup Email
            </DialogTitle>
            <DialogDescription>
              Send an email to the donor with a link to set up their payment method for this
              recurring donation.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="setup-email">Email address</Label>
              <Input
                id="setup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="donor@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="setup-name">
                Donor name <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="setup-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
              />
            </div>
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={sendSetupEmail.isPending || !email}>
              {sendSetupEmail.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Mail className="mr-2 h-4 w-4" />
                  Send Email
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
