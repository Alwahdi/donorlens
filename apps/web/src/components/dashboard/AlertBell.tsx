'use client';

import { Bell } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@dl/ui/components/ui/button';
import { AlertFeed } from './AlertFeed';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export function AlertBell() {
  const [open, setOpen] = useState(false);

  const { data } = useQuery<{ count: number }>({
    queryKey: ['ai-alerts-count'],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/api/ai/alerts/count`, {
        credentials: 'include',
      });
      if (!res.ok) return { count: 0 };
      const json = await res.json();
      return json.data;
    },
    refetchInterval: 30000,
  });

  const count = data?.count ?? 0;

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="relative h-8 w-8 text-muted-foreground hover:text-foreground"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={count > 0 ? `AI Alerts, ${count} unread` : 'AI Alerts'}
      >
        <Bell className="h-3.5 w-3.5" />
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground ring-1 ring-background animate-subtle-pulse"
          >
            {count > 9 ? '9+' : count}
          </span>
        )}
      </Button>

      {open && <AlertFeed onClose={() => setOpen(false)} />}
    </>
  );
}
