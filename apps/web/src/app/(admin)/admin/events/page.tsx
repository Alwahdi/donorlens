'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import { CalendarDays, MapPin, Monitor } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useAdminEvents } from '@/hooks/useAdminQuery';

const STATUS_VARIANTS: Record<string, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  published: 'success',
  draft: 'secondary',
  cancelled: 'destructive',
  completed: 'success',
};

type AdminEvent = {
  id: string;
  name: string;
  org_name: string;
  start_date: string | null;
  end_date: string | null;
  venue_name: string | null;
  is_virtual: boolean;
  attendee_count: number;
  tickets_sold: number;
  status: string;
};

const columns: ColumnDef<AdminEvent>[] = [
  {
    accessorKey: 'name',
    header: 'Name',
    cell: ({ row }) => (
      <span className="text-[13px] font-medium text-foreground">{row.original.name}</span>
    ),
  },
  {
    accessorKey: 'org_name',
    header: 'Organization',
    cell: ({ row }) => <span className="text-[13px] text-foreground">{row.original.org_name}</span>,
  },
  {
    id: 'date',
    accessorKey: 'start_date',
    header: 'Date',
    meta: { type: 'date' as const },
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {row.original.start_date ? new Date(row.original.start_date).toLocaleDateString() : '-'}
      </span>
    ),
  },
  {
    id: 'venue',
    accessorFn: (row) => (row.is_virtual ? 'Virtual' : row.venue_name || 'TBD'),
    header: 'Venue',
    cell: ({ row }) => (
      <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        {row.original.is_virtual ? (
          <>
            <Monitor className="h-3 w-3" /> Virtual
          </>
        ) : (
          <>
            <MapPin className="h-3 w-3" /> {row.original.venue_name || 'TBD'}
          </>
        )}
      </div>
    ),
  },
  {
    accessorKey: 'attendee_count',
    header: 'Attendees',
    cell: ({ row }) => (
      <span className="text-[13px] font-medium tabular-nums text-foreground">
        {Number(row.original.attendee_count || 0)}
      </span>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    meta: {
      type: 'enum' as const,
      filterOptions: [
        { label: 'Published', value: 'published' },
        { label: 'Draft', value: 'draft' },
        { label: 'Cancelled', value: 'cancelled' },
        { label: 'Completed', value: 'completed' },
      ],
    },
    cell: ({ row }) => (
      <Badge variant={STATUS_VARIANTS[row.original.status] ?? 'secondary'} size="sm">
        {row.original.status}
      </Badge>
    ),
  },
];

export default function AdminEventsPage() {
  const [globalFilter, setGlobalFilter] = useState('');

  const { data, isLoading } = useAdminEvents({ page: 1, limit: 500 });
  const events = (data?.data ?? []) as AdminEvent[];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Events</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{events.length} total events</p>
      </motion.div>

      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={events}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-8">
              <CalendarDays className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No events found</p>
            </div>
          }
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
