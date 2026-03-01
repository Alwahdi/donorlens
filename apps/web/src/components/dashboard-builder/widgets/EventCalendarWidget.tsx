'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { useEventListQuery } from '@dl/api';
import { formatShortDate } from '@/lib/format';
import { CalendarDays, MapPin, Globe } from 'lucide-react';

export function EventCalendarWidget() {
  const { data: events = [], isLoading } = useEventListQuery({ status: 'published', limit: 6 });

  return (
    <Card className="h-full border-border/70 shadow-none overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-[13px] font-semibold">Upcoming Events</CardTitle>
      </CardHeader>
      <CardContent className="pt-0 overflow-y-auto max-h-[calc(100%-3rem)]">
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-12 rounded bg-muted/30 animate-pulse" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-6">
            No upcoming events
          </div>
        ) : (
          <div className="space-y-2">
            {events.map((e: any) => (
              <div
                key={e.id}
                className="flex items-start gap-3 rounded-md px-2 py-2 hover:bg-muted/30"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/8 text-primary">
                  <CalendarDays className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{e.name}</p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{formatShortDate(e.startDate)}</span>
                    {e.isVirtual ? (
                      <Globe className="h-3 w-3" />
                    ) : e.venueName ? (
                      <>
                        <MapPin className="h-3 w-3" />
                        <span className="truncate">{e.venueName}</span>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
