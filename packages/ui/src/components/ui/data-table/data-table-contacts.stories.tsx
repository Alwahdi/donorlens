import type { Meta, StoryObj } from '@storybook/react';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, Pencil, Trash2, Mail, Archive, Download, Upload, Plus } from 'lucide-react';
import { DataTable } from './index';
import type { ActionDef, BulkActionDef } from './index';
import { Badge } from '../badge';
import { Avatar, AvatarFallback } from '../avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../dropdown-menu';

// ---------------------------------------------------------------------------
// Mock data types (mirrors @dl/shared ContactSummary)
// ---------------------------------------------------------------------------

type DonorStatus = 'active' | 'lapsed' | 'prospect' | 'inactive';

interface ContactSummary {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  donorStatus: DonorStatus;
  totalGiven: number;
  totalGifts: number;
  lastGiftDate?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getInitials(firstName?: string, lastName?: string): string {
  const first = firstName?.charAt(0)?.toUpperCase() ?? '';
  const last = lastName?.charAt(0)?.toUpperCase() ?? '';
  return first + last || '?';
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const STATUS_LABELS: Record<DonorStatus, string> = {
  active: 'Active',
  lapsed: 'Lapsed',
  prospect: 'Prospect',
  inactive: 'Inactive',
};

const STATUS_VARIANT: Record<DonorStatus, 'success' | 'warning' | 'info' | 'secondary'> = {
  active: 'success',
  lapsed: 'warning',
  prospect: 'info',
  inactive: 'secondary',
};

// ---------------------------------------------------------------------------
// Mock dataset
// ---------------------------------------------------------------------------

const CONTACTS: ContactSummary[] = [
  {
    id: '1',
    firstName: 'Sarah',
    lastName: 'Johnson',
    email: 'sarah@example.com',
    donorStatus: 'active',
    totalGiven: 12500,
    totalGifts: 8,
    lastGiftDate: '2026-01-15',
  },
  {
    id: '2',
    firstName: 'Michael',
    lastName: 'Chen',
    email: 'mchen@example.com',
    donorStatus: 'active',
    totalGiven: 8750,
    totalGifts: 5,
    lastGiftDate: '2026-01-28',
  },
  {
    id: '3',
    firstName: 'Emily',
    lastName: 'Williams',
    email: 'ewilliams@example.com',
    donorStatus: 'lapsed',
    totalGiven: 3200,
    totalGifts: 3,
    lastGiftDate: '2025-06-10',
  },
  {
    id: '4',
    firstName: 'James',
    lastName: 'Brown',
    email: 'jbrown@example.com',
    donorStatus: 'prospect',
    totalGiven: 0,
    totalGifts: 0,
  },
  {
    id: '5',
    firstName: 'Olivia',
    lastName: 'Martinez',
    email: 'olivia.m@example.com',
    donorStatus: 'active',
    totalGiven: 45000,
    totalGifts: 22,
    lastGiftDate: '2026-02-01',
  },
  {
    id: '6',
    firstName: 'David',
    lastName: 'Lee',
    email: 'dlee@example.com',
    donorStatus: 'inactive',
    totalGiven: 500,
    totalGifts: 1,
    lastGiftDate: '2024-11-20',
  },
  {
    id: '7',
    firstName: 'Sophia',
    lastName: 'Anderson',
    email: 'sophia.a@example.com',
    donorStatus: 'active',
    totalGiven: 6800,
    totalGifts: 4,
    lastGiftDate: '2026-01-05',
  },
  {
    id: '8',
    firstName: 'Daniel',
    lastName: 'Taylor',
    email: 'dtaylor@example.com',
    donorStatus: 'lapsed',
    totalGiven: 1500,
    totalGifts: 2,
    lastGiftDate: '2025-03-18',
  },
  {
    id: '9',
    firstName: 'Ava',
    lastName: 'Thomas',
    email: 'ava.t@example.com',
    donorStatus: 'prospect',
    totalGiven: 0,
    totalGifts: 0,
  },
  {
    id: '10',
    firstName: 'William',
    lastName: 'Jackson',
    email: 'wjackson@example.com',
    donorStatus: 'active',
    totalGiven: 22300,
    totalGifts: 15,
    lastGiftDate: '2026-01-22',
  },
  {
    id: '11',
    firstName: 'Isabella',
    lastName: 'White',
    email: 'iwhite@example.com',
    donorStatus: 'active',
    totalGiven: 9100,
    totalGifts: 6,
    lastGiftDate: '2025-12-30',
  },
  {
    id: '12',
    firstName: 'Benjamin',
    lastName: 'Harris',
    email: 'bharris@example.com',
    donorStatus: 'inactive',
    totalGiven: 250,
    totalGifts: 1,
    lastGiftDate: '2024-08-05',
  },
];

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

const columns: ColumnDef<ContactSummary>[] = [
  {
    id: 'name',
    accessorFn: (row) => `${row.firstName} ${row.lastName}`.trim(),
    header: 'Name',
    cell: ({ row }) => {
      const contact = row.original;
      const fullName = [contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'Unknown';
      return (
        <div className="flex items-center gap-2">
          <Avatar className="h-6 w-6">
            <AvatarFallback className="bg-muted text-muted-foreground text-[10px]">
              {getInitials(contact.firstName, contact.lastName)}
            </AvatarFallback>
          </Avatar>
          <span className="text-xs font-medium">{fullName}</span>
        </div>
      );
    },
  },
  {
    accessorKey: 'donorStatus',
    header: 'Status',
    meta: {
      type: 'enum' as const,
      filterOptions: Object.entries(STATUS_LABELS).map(([value, label]) => ({ label, value })),
    },
    cell: ({ row }) => {
      const status = row.original.donorStatus;
      return (
        <Badge variant={STATUS_VARIANT[status]} size="sm" shape="pill" dot>
          {STATUS_LABELS[status]}
        </Badge>
      );
    },
  },
  {
    accessorKey: 'totalGiven',
    header: 'Total Given',
    meta: { type: 'currency' as const },
    cell: ({ row }) => (
      <div className="flex flex-col leading-tight">
        <span className="text-xs font-medium tabular-nums">
          {formatCurrency(row.original.totalGiven ?? 0)}
        </span>
        {!!row.original.totalGifts && (
          <span className="text-[10px] text-muted-foreground">{row.original.totalGifts} gifts</span>
        )}
      </div>
    ),
  },
  {
    accessorKey: 'lastGiftDate',
    header: 'Last Gift',
    meta: { type: 'date' as const },
    cell: ({ row }) => (row.original.lastGiftDate ? formatDate(row.original.lastGiftDate) : '-'),
  },
];

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

const noop = () => {};

const actions: ActionDef<ContactSummary>[] = [
  { id: 'view', label: 'View', icon: Eye, onAction: noop },
  { id: 'edit', label: 'Edit', icon: Pencil, onAction: noop },
  { id: 'delete', label: 'Delete', icon: Trash2, variant: 'destructive', onAction: noop },
];

const bulkActions: BulkActionDef<ContactSummary>[] = [
  { id: 'export', label: 'Export', icon: Download, onAction: noop },
  { id: 'email', label: 'Send Email', icon: Mail, minSelection: 1, onAction: noop },
  {
    id: 'archive',
    label: 'Archive',
    icon: Archive,
    minSelection: 1,
    confirm: {
      title: 'Archive Contacts',
      description: (rows) => `Are you sure you want to archive ${rows.length} contact(s)?`,
    },
    onAction: noop,
  },
  {
    id: 'delete',
    label: 'Delete',
    icon: Trash2,
    variant: 'destructive',
    minSelection: 1,
    confirm: {
      title: 'Delete Contacts',
      description: (rows) =>
        `Are you sure you want to delete ${rows.length} contact(s)? This action cannot be undone.`,
    },
    onAction: noop,
  },
];

// ---------------------------------------------------------------------------
// Toolbar actions dropdown
// ---------------------------------------------------------------------------

const ToolbarActions = () => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
        <Plus className="h-3.5 w-3.5" />
        Actions
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem>
        <Plus className="mr-2 h-4 w-4" />
        Create Contact
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem>
        <Upload className="mr-2 h-4 w-4" />
        Import CSV
      </DropdownMenuItem>
      <DropdownMenuItem>
        <Download className="mr-2 h-4 w-4" />
        Export CSV
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

// ---------------------------------------------------------------------------
// Story meta
// ---------------------------------------------------------------------------

const meta = {
  title: 'DataTable/Contacts List',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// ---------------------------------------------------------------------------
// Stories
// ---------------------------------------------------------------------------

export const Default: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={CONTACTS}
      density="compact"
      enableMultiSort
      enableRowSelection
      selectionMode="multi"
      actions={actions}
      bulkActions={bulkActions}
      enableContextMenu
      pagination={{ pageIndex: 0, pageSize: 25, pageSizeOptions: [10, 25, 50] }}
      totalRows={CONTACTS.length}
      toolbarRight={<ToolbarActions />}
      onRowClick={noop}
      emptyState={
        <div className="flex flex-col items-center gap-2 py-8">
          <span className="text-lg font-medium">No contacts found</span>
          <span className="text-muted-foreground">
            Try adjusting your search or filters, or create a new contact.
          </span>
        </div>
      }
    />
  ),
};

export const WithSearch: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={CONTACTS}
      density="compact"
      enableMultiSort
      globalFilter=""
      onGlobalFilterChange={noop}
      enableRowSelection
      selectionMode="multi"
      actions={actions}
      bulkActions={bulkActions}
      enableContextMenu
      pagination={{ pageIndex: 0, pageSize: 25, pageSizeOptions: [10, 25, 50] }}
      totalRows={CONTACTS.length}
      toolbarRight={<ToolbarActions />}
      onRowClick={noop}
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={[]}
      loading
      loadingRows={8}
      density="compact"
      enableRowSelection
      selectionMode="multi"
      pagination={{ pageIndex: 0, pageSize: 25, pageSizeOptions: [10, 25, 50] }}
      totalRows={0}
      toolbarRight={<ToolbarActions />}
    />
  ),
};

export const Empty: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={[]}
      density="compact"
      enableRowSelection
      selectionMode="multi"
      pagination={{ pageIndex: 0, pageSize: 25, pageSizeOptions: [10, 25, 50] }}
      totalRows={0}
      toolbarRight={<ToolbarActions />}
      emptyState={
        <div className="flex flex-col items-center gap-2 py-8">
          <span className="text-lg font-medium">No contacts found</span>
          <span className="text-muted-foreground">
            Try adjusting your search or filters, or create a new contact.
          </span>
        </div>
      }
    />
  ),
};

export const NormalDensity: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={CONTACTS.slice(0, 6)}
      density="normal"
      enableMultiSort
      enableRowSelection
      selectionMode="multi"
      actions={actions}
      pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 25, 50] }}
      totalRows={6}
      toolbarRight={<ToolbarActions />}
      onRowClick={noop}
    />
  ),
};

export const SpaciousDensity: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={CONTACTS.slice(0, 5)}
      density="spacious"
      enableMultiSort
      enableRowSelection
      selectionMode="multi"
      actions={actions}
      pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 25, 50] }}
      totalRows={5}
      toolbarRight={<ToolbarActions />}
      onRowClick={noop}
    />
  ),
};

export const HighlightedRows: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={CONTACTS}
      density="compact"
      enableMultiSort
      enableRowSelection
      selectionMode="multi"
      actions={actions}
      highlightedRows={new Set(['1', '5', '10'])}
      pagination={{ pageIndex: 0, pageSize: 25, pageSizeOptions: [10, 25, 50] }}
      totalRows={CONTACTS.length}
      toolbarRight={<ToolbarActions />}
      onRowClick={noop}
    />
  ),
};

export const FewRows: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={CONTACTS.slice(0, 3)}
      density="compact"
      enableMultiSort
      actions={actions}
      pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 25, 50] }}
      totalRows={3}
      toolbarRight={<ToolbarActions />}
      onRowClick={noop}
    />
  ),
};
