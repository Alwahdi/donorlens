'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, Table2 } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

interface Column {
  name: string;
  type: string;
  note?: string;
}

interface TableDef {
  name: string;
  columns: Column[];
}

const SCHEMA: TableDef[] = [
  {
    name: 'contacts',
    columns: [
      { name: 'id', type: 'UUID' },
      { name: 'first_name', type: 'TEXT' },
      { name: 'last_name', type: 'TEXT' },
      { name: 'email', type: 'TEXT' },
      { name: 'phone', type: 'TEXT' },
      { name: 'donor_status', type: 'TEXT', note: 'active|lapsed|prospect|inactive' },
      { name: 'total_given', type: 'BIGINT', note: 'cents' },
      { name: 'total_gifts', type: 'INT' },
      { name: 'last_gift_date', type: 'TIMESTAMPTZ' },
      { name: 'tags', type: 'TEXT[]' },
      { name: 'created_at', type: 'TIMESTAMPTZ' },
    ],
  },
  {
    name: 'donations',
    columns: [
      { name: 'id', type: 'UUID' },
      { name: 'contact_id', type: 'UUID', note: 'FK→contacts' },
      { name: 'campaign_id', type: 'UUID', note: 'FK→campaigns' },
      { name: 'amount', type: 'BIGINT', note: 'cents' },
      { name: 'currency', type: 'TEXT' },
      { name: 'payment_method', type: 'TEXT' },
      { name: 'donation_date', type: 'TIMESTAMPTZ' },
      { name: 'memo', type: 'TEXT' },
      { name: 'created_at', type: 'TIMESTAMPTZ' },
    ],
  },
  {
    name: 'campaigns',
    columns: [
      { name: 'id', type: 'UUID' },
      { name: 'name', type: 'TEXT' },
      { name: 'description', type: 'TEXT' },
      { name: 'goal_amount', type: 'BIGINT', note: 'cents' },
      { name: 'raised_amount', type: 'BIGINT', note: 'cents' },
      { name: 'status', type: 'TEXT' },
      { name: 'start_date', type: 'TIMESTAMPTZ' },
      { name: 'end_date', type: 'TIMESTAMPTZ' },
      { name: 'created_at', type: 'TIMESTAMPTZ' },
    ],
  },
  {
    name: 'events',
    columns: [
      { name: 'id', type: 'UUID' },
      { name: 'name', type: 'TEXT' },
      { name: 'start_date', type: 'TIMESTAMPTZ' },
      { name: 'end_date', type: 'TIMESTAMPTZ' },
      { name: 'venue_name', type: 'TEXT' },
      { name: 'status', type: 'TEXT' },
      { name: 'capacity', type: 'INT' },
      { name: 'created_at', type: 'TIMESTAMPTZ' },
    ],
  },
  {
    name: 'event_attendees',
    columns: [
      { name: 'id', type: 'UUID' },
      { name: 'event_id', type: 'UUID', note: 'FK→events' },
      { name: 'contact_id', type: 'UUID', note: 'FK→contacts' },
      { name: 'ticket_id', type: 'UUID' },
      { name: 'status', type: 'TEXT' },
      { name: 'checked_in_at', type: 'TIMESTAMPTZ' },
      { name: 'created_at', type: 'TIMESTAMPTZ' },
    ],
  },
  {
    name: 'communications',
    columns: [
      { name: 'id', type: 'UUID' },
      { name: 'contact_id', type: 'UUID', note: 'FK→contacts' },
      { name: 'type', type: 'TEXT' },
      { name: 'subject', type: 'TEXT' },
      { name: 'status', type: 'TEXT' },
      { name: 'sent_at', type: 'TIMESTAMPTZ' },
      { name: 'opened_at', type: 'TIMESTAMPTZ' },
      { name: 'created_at', type: 'TIMESTAMPTZ' },
    ],
  },
  {
    name: 'recurring_donations',
    columns: [
      { name: 'id', type: 'UUID' },
      { name: 'contact_id', type: 'UUID', note: 'FK→contacts' },
      { name: 'amount', type: 'BIGINT', note: 'cents' },
      { name: 'frequency', type: 'TEXT' },
      { name: 'status', type: 'TEXT' },
      { name: 'next_charge_date', type: 'TIMESTAMPTZ' },
      { name: 'created_at', type: 'TIMESTAMPTZ' },
    ],
  },
  {
    name: 'pledges',
    columns: [
      { name: 'id', type: 'UUID' },
      { name: 'contact_id', type: 'UUID', note: 'FK→contacts' },
      { name: 'campaign_id', type: 'UUID', note: 'FK→campaigns' },
      { name: 'total_amount', type: 'BIGINT', note: 'cents' },
      { name: 'paid_amount', type: 'BIGINT', note: 'cents' },
      { name: 'status', type: 'TEXT' },
      { name: 'created_at', type: 'TIMESTAMPTZ' },
    ],
  },
];

export function SchemaReference() {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div className="space-y-0.5">
      <h3 className="text-[12px] font-medium text-muted-foreground mb-2 uppercase tracking-wider">
        Schema Reference
      </h3>
      {SCHEMA.map((table) => (
        <div key={table.name}>
          <button
            type="button"
            onClick={() => setExpanded(expanded === table.name ? null : table.name)}
            className={cn(
              'flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[12px] transition-colors',
              'hover:bg-muted/50',
              expanded === table.name && 'bg-muted/50 text-foreground'
            )}
          >
            {expanded === table.name ? (
              <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
            )}
            <Table2 className="h-3 w-3 shrink-0 text-muted-foreground" />
            <span className="font-mono text-foreground">{table.name}</span>
          </button>
          {expanded === table.name && (
            <div className="ml-7 mb-1 space-y-0">
              {table.columns.map((col) => (
                <div key={col.name} className="flex items-baseline gap-2 px-2 py-0.5 text-[11px]">
                  <span className="font-mono text-foreground">{col.name}</span>
                  <span className="text-muted-foreground">{col.type}</span>
                  {col.note && (
                    <span className="text-muted-foreground/60 text-[10px]">{col.note}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      <p className="mt-3 px-2 text-[10px] text-muted-foreground/60 leading-relaxed">
        All tables have <span className="font-mono">organization_id</span>. Amounts are in cents
        (divide by 100). Use <span className="font-mono">$1</span> for org ID.
      </p>
    </div>
  );
}
