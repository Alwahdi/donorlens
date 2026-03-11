import { Plus, Eye, Download, Mail, RefreshCcw, CheckCheck, Ban, Trash2 } from 'lucide-react';
import { Permission } from '@/lib/permissions';
import { donationApi, recurringDonationApi, bulkOperationsApi } from '@dl/api';
import type { ModuleCapabilities } from '../types';
import type { Donation } from '@/hooks/use-donations';

export const donationCapabilities: ModuleCapabilities<Donation> = {
  module: 'donations',
  entityLabel: 'Donation',
  groups: [
    {
      id: 'lifecycle',
      label: 'Manage',
      intent: 'lifecycle',
      actions: [
        {
          id: 'create',
          label: 'Record Donation',
          icon: Plus,
          intent: 'lifecycle',
          scope: 'global',
          permission: Permission.DONATION_CREATE,
          keywords: ['create', 'add', 'new', 'donation', 'record'],
          execute: (_, deps) => deps.openSheet('record-donation'),
        },
      ],
    },
    {
      id: 'receipts',
      label: 'Receipts',
      intent: 'communication',
      actions: [
        {
          id: 'download-receipt',
          label: 'Download Receipt',
          icon: Download,
          intent: 'communication',
          scope: 'single',
          isAvailable: (d) => d.status === 'completed',
          execute: async (donation, deps) => {
            try {
              const url = await donationApi.getReceipt(donation.id);
              const a = document.createElement('a');
              a.href = url;
              a.download = `receipt-${donation.receiptNumber || donation.id.slice(0, 8)}.pdf`;
              a.click();
              URL.revokeObjectURL(url);
            } catch {
              deps.toast.error('Failed to download receipt');
            }
          },
        },
        {
          id: 'resend-receipt',
          label: 'Resend Receipt Email',
          icon: Mail,
          intent: 'communication',
          scope: 'single',
          isAvailable: (d) => d.status === 'completed',
          execute: async (donation, deps) => {
            try {
              const result = await deps.mutations.resendReceipt.mutateAsync(donation.id);
              deps.toast.success(`Receipt email sent to ${result.sentTo}`);
            } catch (err: any) {
              deps.toast.error(err.message || 'Failed to resend receipt');
            }
          },
        },
      ],
    },
    {
      id: 'status',
      label: 'Status',
      intent: 'lifecycle',
      actions: [
        {
          id: 'mark-paid',
          label: 'Mark as Paid',
          icon: CheckCheck,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.DONATION_UPDATE,
          isAvailable: (d) => d.status === 'pending',
          confirm: {
            title: 'Mark as paid',
            description: (d) => `Mark the ${d.amount} donation from ${d.donorName} as paid?`,
          },
          execute: async (donation, deps) => {
            try {
              await donationApi.update(donation.id, { status: 'completed' });
              deps.toast.success('Donation marked as paid');
            } catch {
              deps.toast.error('Failed to update donation status');
            }
          },
        },
        {
          id: 'issue-refund',
          label: 'Issue Refund',
          icon: RefreshCcw,
          intent: 'lifecycle',
          scope: 'single',
          variant: 'destructive',
          permission: Permission.DONATION_REFUND,
          isAvailable: (d) => d.status === 'completed',
          confirm: {
            title: 'Issue refund',
            description: (d) =>
              `Refund ${d.amount} to ${d.donorName}? This action cannot be undone.`,
          },
          execute: async (donation, deps) => {
            try {
              await donationApi.update(donation.id, { status: 'refunded' });
              deps.toast.success(`Refund issued for ${donation.donorName}`);
            } catch (err: any) {
              deps.toast.error(err.message || 'Failed to issue refund');
            }
          },
        },
        {
          id: 'retry-payment',
          label: 'Retry Payment',
          icon: RefreshCcw,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.DONATION_UPDATE,
          isAvailable: (d) => d.status === 'failed',
          execute: async (donation, deps) => {
            try {
              if (donation.isRecurring && donation.stripeSubscriptionId) {
                await recurringDonationApi.retryPayment(donation.stripeSubscriptionId);
                deps.toast.success('Payment retry initiated');
              } else {
                deps.toast.info('Manual payment retry — contact donor to resubmit');
              }
            } catch (err: any) {
              deps.toast.error(err.message || 'Failed to retry payment');
            }
          },
        },
        {
          id: 'cancel-recurring',
          label: 'Cancel Recurring',
          icon: Ban,
          intent: 'lifecycle',
          scope: 'single',
          variant: 'destructive',
          isAvailable: (d) => !!d.isRecurring && !!d.stripeSubscriptionId,
          confirm: {
            title: 'Cancel recurring donation',
            description: (d) => `Cancel recurring donation of ${d.amount} from ${d.donorName}?`,
          },
          execute: async (donation, deps) => {
            await deps.mutations.cancelRecurring.mutateAsync(donation.stripeSubscriptionId!);
          },
        },
      ],
    },
    {
      id: 'export',
      label: 'Export',
      intent: 'export',
      actions: [
        {
          id: 'export-single',
          label: 'Export',
          icon: Download,
          intent: 'export',
          scope: 'single',
          permission: Permission.DONATION_READ,
          execute: (donation, deps) => {
            const headers = [
              'Date',
              'Donor',
              'Amount',
              'Campaign',
              'Status',
              'Payment Method',
              'Receipt',
            ];
            const row = [
              donation.date,
              donation.donorName,
              donation.amount,
              donation.campaign || 'General',
              donation.status,
              donation.paymentMethod,
              donation.receiptNumber || '',
            ].join(',');
            const csv = [headers.join(','), row].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `donation-${donation.id}-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            deps.toast.success('Donation exported');
          },
        },
      ],
    },
    {
      id: 'navigation',
      label: 'View',
      intent: 'navigation',
      actions: [
        {
          id: 'view-details',
          label: 'View Details',
          icon: Eye,
          intent: 'navigation',
          scope: 'single',
          execute: (donation, deps) => deps.router.push(`/dashboard/donations/${donation.id}`),
        },
      ],
    },
  ],
  bulkGroups: [
    {
      id: 'bulk-export',
      label: 'Export',
      intent: 'export',
      actions: [
        {
          id: 'export-csv',
          label: 'Export CSV',
          icon: Download,
          intent: 'export',
          scope: 'bulk',
          permission: Permission.DONATION_READ,
          execute: (donations, deps) => {
            const headers = ['Date', 'Donor', 'Amount', 'Campaign', 'Status'];
            const csvRows = donations.map((r) =>
              [r.date, r.donorName, r.amount, r.campaign || 'General', r.status].join(',')
            );
            const csv = [headers.join(','), ...csvRows].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `donations-export-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            deps.toast.success(`Exported ${donations.length} donations`);
          },
        },
      ],
    },
    {
      id: 'bulk-destructive',
      label: 'Delete',
      intent: 'destructive',
      actions: [
        {
          id: 'delete-selected',
          label: 'Delete Selected',
          icon: Trash2,
          intent: 'destructive',
          scope: 'bulk',
          variant: 'destructive',
          permission: Permission.DONATION_DELETE,
          confirm: {
            title: 'Delete donations',
            description: (donations) =>
              `Delete ${donations.length} donations? This action cannot be undone.`,
          },
          execute: async (donations, deps) => {
            await bulkOperationsApi.deleteDonations({
              ids: donations.map((d) => d.id),
            });
            deps.toast.success(`Deleted ${donations.length} donations`);
          },
        },
      ],
    },
  ],
};
