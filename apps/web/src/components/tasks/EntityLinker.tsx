'use client';

import { useState, useMemo } from 'react';
import { Link2, User, Calendar, Megaphone, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@dl/ui/components/ui/popover';
import { Input } from '@dl/ui/components/ui/input';
import { cn } from '@dl/ui/lib/utils';
import { useDonorListQuery, useCampaignListQuery, useEventListQuery, type Donor } from '@dl/api';

export type EntityType = 'donor' | 'campaign' | 'event';

export interface LinkedEntity {
  type: EntityType;
  id: string;
  label: string;
}

interface EntityLinkerProps {
  value: LinkedEntity | null;
  onChange: (entity: LinkedEntity | null) => void;
  compact?: boolean;
}

const TABS: { type: EntityType; label: string; icon: React.ElementType }[] = [
  { type: 'donor', label: 'Donor', icon: User },
  { type: 'campaign', label: 'Campaign', icon: Megaphone },
  { type: 'event', label: 'Event', icon: Calendar },
];

function getDonorName(d: Donor): string {
  const parts = [d.firstName, d.lastName].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : d.email || 'Unnamed';
}

export function EntityLinker({ value, onChange, compact }: EntityLinkerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<EntityType>('donor');
  const [search, setSearch] = useState('');

  const { data: donors = [] } = useDonorListQuery({ limit: 100 });
  const { data: campaigns = [] } = useCampaignListQuery({});
  const { data: events = [] } = useEventListQuery({});

  const filteredItems = useMemo(() => {
    const q = search.toLowerCase();
    if (tab === 'donor') {
      return donors
        .filter(
          (d) => getDonorName(d).toLowerCase().includes(q) || d.email?.toLowerCase().includes(q)
        )
        .slice(0, 30)
        .map((d) => ({ id: d.id, label: getDonorName(d), sub: d.email }));
    }
    if (tab === 'campaign') {
      return campaigns
        .filter((c) => c.name.toLowerCase().includes(q))
        .slice(0, 30)
        .map((c) => ({ id: c.id, label: c.name, sub: c.status }));
    }
    return events
      .filter((e) => e.name.toLowerCase().includes(q))
      .slice(0, 30)
      .map((e) => ({ id: e.id, label: e.name, sub: e.status }));
  }, [tab, search, donors, campaigns, events]);

  const handleSelect = (id: string, label: string) => {
    onChange({ type: tab, id, label });
    setOpen(false);
    setSearch('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
  };

  const resolvedLabel = useMemo(() => {
    if (!value) return '';
    if (value.label) return value.label;
    if (value.type === 'donor') {
      const d = donors.find((x) => x.id === value.id);
      return d ? getDonorName(d) : 'Donor';
    }
    if (value.type === 'campaign') {
      const c = campaigns.find((x) => x.id === value.id);
      return c?.name ?? 'Campaign';
    }
    const e = events.find((x) => x.id === value.id);
    return e?.name ?? 'Event';
  }, [value, donors, campaigns, events]);

  if (value) {
    const tabCfg = TABS.find((t) => t.type === value.type);
    const Icon = tabCfg?.icon ?? Link2;
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground max-w-[160px]">
        <Icon className="h-2.5 w-2.5 shrink-0" />
        <span className="truncate">{resolvedLabel}</span>
        <button type="button" onClick={handleClear} className="shrink-0 hover:text-foreground">
          <X className="h-2.5 w-2.5" />
        </button>
      </span>
    );
  }

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setSearch('');
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'shrink-0 flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted/60 transition-colors',
            compact && 'opacity-0 group-hover:opacity-60'
          )}
        >
          <Link2 className="h-3 w-3" />
          Link
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <div className="flex border-b border-border/40">
          {TABS.map((t) => (
            <button
              key={t.type}
              type="button"
              onClick={() => {
                setTab(t.type);
                setSearch('');
              }}
              className={cn(
                'flex-1 px-2 py-1.5 text-[11px] font-medium transition-colors',
                tab === t.type
                  ? 'text-foreground border-b-2 border-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="p-1.5">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${tab}s...`}
            autoFocus
            className="h-7 text-[12px]"
          />
        </div>
        <div className="max-h-[200px] overflow-y-auto px-1 pb-1">
          {filteredItems.length === 0 ? (
            <p className="py-4 text-center text-[11px] text-muted-foreground">No results</p>
          ) : (
            filteredItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id, item.label)}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-muted/60"
              >
                <span className="text-[12px] font-medium text-foreground truncate flex-1">
                  {item.label}
                </span>
                {item.sub && (
                  <span className="text-[10px] text-muted-foreground shrink-0 truncate max-w-[80px]">
                    {item.sub}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
