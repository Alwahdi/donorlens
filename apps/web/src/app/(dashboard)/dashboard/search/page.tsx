'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input, Badge, Skeleton } from '@dl/ui/components/ui';
import {
  Search,
  Users,
  Heart,
  Megaphone,
  CalendarDays,
  ArrowRight,
  SearchX,
  Sparkles,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { useSearchQuery, type SearchEntityType, type SearchResultItem } from '@dl/api';

const TYPE_CONFIG: Record<
  SearchEntityType,
  { label: string; icon: typeof Users; color: string; badgeClass: string }
> = {
  contacts: {
    label: 'Contacts',
    icon: Users,
    color: 'text-blue-600 dark:text-blue-400',
    badgeClass:
      'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800',
  },
  donations: {
    label: 'Donations',
    icon: Heart,
    color: 'text-emerald-600 dark:text-emerald-400',
    badgeClass:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
  },
  campaigns: {
    label: 'Campaigns',
    icon: Megaphone,
    color: 'text-violet-600 dark:text-violet-400',
    badgeClass:
      'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-200 dark:border-violet-800',
  },
};

const ALL_TYPES: SearchEntityType[] = ['contacts', 'donations', 'campaigns'];

function RelevanceBar({ rank }: { rank: number }) {
  const normalized = Math.min(Math.max(rank * 100, 5), 100);
  return (
    <div className="flex items-center gap-1.5">
      <div className="h-1 w-12 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-primary/40 transition-all"
          style={{ width: `${normalized}%` }}
        />
      </div>
    </div>
  );
}

function ResultCard({ item, onClick }: { item: SearchResultItem; onClick: () => void }) {
  const cfg = TYPE_CONFIG[item.type];
  const Icon = cfg.icon;
  return (
    <button
      onClick={onClick}
      className={cn(
        'group flex w-full items-center gap-3 rounded-lg border border-transparent px-3.5 py-3',
        'text-left transition-all hover:bg-accent/50 hover:border-border',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
      )}
    >
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted/50',
          cfg.color
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="truncate text-[13px] font-medium text-foreground">{item.title}</p>
        <p className="truncate text-[11px] text-muted-foreground">{item.subtitle}</p>
      </div>
      <RelevanceBar rank={item.rank} />
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/0 transition-colors group-hover:text-muted-foreground" />
    </button>
  );
}

function ResultSkeleton() {
  return (
    <div className="flex items-center gap-3 px-3.5 py-3">
      <Skeleton className="h-9 w-9 rounded-lg" />
      <div className="flex-1 space-y-1.5">
        <Skeleton className="h-3.5 w-40" />
        <Skeleton className="h-3 w-28" />
      </div>
      <Skeleton className="h-1 w-12 rounded-full" />
    </div>
  );
}

function CategorySection({
  type,
  items,
  onNavigate,
}: {
  type: SearchEntityType;
  items: SearchResultItem[];
  onNavigate: (url: string) => void;
}) {
  const cfg = TYPE_CONFIG[type];
  const Icon = cfg.icon;
  if (items.length === 0) return null;

  return (
    <div>
      <div className="flex items-center gap-2 px-3.5 mb-1">
        <Icon className={cn('h-3.5 w-3.5', cfg.color)} />
        <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
          {cfg.label}
        </h3>
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
          {items.length}
        </Badge>
      </div>
      <div className="space-y-0.5">
        {items.map((item) => (
          <ResultCard key={item.id} item={item} onClick={() => onNavigate(item.url)} />
        ))}
      </div>
    </div>
  );
}

export default function SearchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';

  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchEntityType | 'all'>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const url = debouncedQuery
      ? `/dashboard/search?q=${encodeURIComponent(debouncedQuery)}`
      : '/dashboard/search';
    router.replace(url, { scroll: false });
  }, [debouncedQuery, router]);

  const searchParams_ = useMemo(
    () => (debouncedQuery.length >= 2 ? { q: debouncedQuery, limit: 10 } : null),
    [debouncedQuery]
  );

  const { data, isLoading, isFetching } = useSearchQuery(searchParams_);

  const totalResults = useMemo(() => {
    if (!data) return 0;
    return data.contacts.length + data.campaigns.length + data.donations.length;
  }, [data]);

  const typeCounts = useMemo(() => {
    if (!data) return { contacts: 0, campaigns: 0, donations: 0 };
    return {
      contacts: data.contacts.length,
      campaigns: data.campaigns.length,
      donations: data.donations.length,
    };
  }, [data]);

  const filteredTypes = useMemo<SearchEntityType[]>(() => {
    if (activeFilter === 'all') return ALL_TYPES;
    return [activeFilter];
  }, [activeFilter]);

  const handleNavigate = useCallback((url: string) => router.push(url), [router]);

  const hasQuery = debouncedQuery.length >= 2;
  const hasResults = hasQuery && data && totalResults > 0;
  const noResults = hasQuery && data && totalResults === 0 && !isLoading;

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      {/* Search Header */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center gap-2 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <Search className="h-5 w-5 text-primary" />
          </div>
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground mb-1">Search</h1>
        <p className="text-[13px] text-muted-foreground">
          Find contacts, donations, and campaigns across your organization
        </p>
      </div>

      {/* Search Input */}
      <div className="relative mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, email, amount, campaign..."
          className="pl-10 h-11 text-[14px] bg-background"
        />
        {isFetching && (
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/20 border-t-muted-foreground" />
          </div>
        )}
      </div>

      {/* Filter Chips */}
      {hasQuery && (
        <div className="flex flex-wrap gap-1.5 mb-6">
          <button
            onClick={() => setActiveFilter('all')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors',
              activeFilter === 'all'
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background text-muted-foreground border-border hover:bg-accent'
            )}
          >
            All
            {data && <span className="tabular-nums">{totalResults}</span>}
          </button>
          {ALL_TYPES.map((type) => {
            const cfg = TYPE_CONFIG[type];
            const Icon = cfg.icon;
            const count = typeCounts[type];
            return (
              <button
                key={type}
                onClick={() => setActiveFilter(type)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors',
                  activeFilter === type
                    ? cn(cfg.badgeClass, 'border')
                    : 'bg-background text-muted-foreground border-border hover:bg-accent'
                )}
              >
                <Icon className="h-3 w-3" />
                {cfg.label}
                {data && <span className="tabular-nums">{count}</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Loading State */}
      {isLoading && hasQuery && (
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-1">
              <div className="flex items-center gap-2 px-3.5 mb-2">
                <Skeleton className="h-3.5 w-3.5 rounded" />
                <Skeleton className="h-3 w-20" />
              </div>
              <ResultSkeleton />
              <ResultSkeleton />
            </div>
          ))}
        </div>
      )}

      {/* Results */}
      {hasResults && !isLoading && (
        <div className="space-y-6">
          {filteredTypes.map((type) => (
            <CategorySection
              key={type}
              type={type}
              items={data[type]}
              onNavigate={handleNavigate}
            />
          ))}
        </div>
      )}

      {/* No Results */}
      {noResults && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-3">
            <SearchX className="h-8 w-8 text-muted-foreground/40" />
          </div>
          <h3 className="text-sm font-medium mb-1">No results found</h3>
          <p className="text-[13px] text-muted-foreground max-w-sm mb-6">
            No matches for &ldquo;{debouncedQuery}&rdquo;. Try adjusting your search terms.
          </p>
          <div className="space-y-2 text-left">
            <p className="text-[12px] font-medium text-muted-foreground uppercase tracking-wider">
              Suggestions
            </p>
            <ul className="space-y-1.5 text-[13px] text-muted-foreground">
              <li className="flex items-center gap-2">
                <Sparkles className="h-3 w-3 shrink-0" />
                Check spelling or try broader keywords
              </li>
              <li className="flex items-center gap-2">
                <Sparkles className="h-3 w-3 shrink-0" />
                Search by email address for contacts
              </li>
              <li className="flex items-center gap-2">
                <Sparkles className="h-3 w-3 shrink-0" />
                Use campaign names or donor names
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Initial State */}
      {!hasQuery && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-3">
            <Search className="h-8 w-8 text-muted-foreground/20" />
          </div>
          <p className="text-[13px] text-muted-foreground">
            Start typing to search across your organization
          </p>
        </div>
      )}
    </div>
  );
}
