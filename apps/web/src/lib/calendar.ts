export interface CalendarEvent {
  name: string;
  description?: string;
  startDate: string;
  endDate?: string;
  venueName?: string;
  venueAddress?: string;
  isVirtual?: boolean;
  virtualUrl?: string;
}

function formatIcsDate(d: string): string {
  return new Date(d).toISOString().replace(/[-:]/g, '').replace('.000', '');
}

function defaultEndDate(startDate: string): string {
  return new Date(new Date(startDate).getTime() + 2 * 60 * 60 * 1000).toISOString();
}

function resolveLocation(event: CalendarEvent): string {
  if (event.isVirtual) return event.virtualUrl || 'Online';
  return [event.venueName, event.venueAddress].filter(Boolean).join(', ');
}

export function generateIcsContent(event: CalendarEvent): string {
  const start = formatIcsDate(event.startDate);
  const end = formatIcsDate(event.endDate || defaultEndDate(event.startDate));
  const location = resolveLocation(event);

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DonorLens//Event//EN',
    'BEGIN:VEVENT',
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${event.name}`,
    ...(event.description
      ? [`DESCRIPTION:${event.description.replace(/\n/g, '\\n').slice(0, 500)}`]
      : []),
    `LOCATION:${location}`,
    `UID:${Date.now()}@donorlens.ai`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadIcs(event: CalendarEvent): void {
  const content = generateIcsContent(event);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${event.name.replace(/[^a-z0-9]/gi, '_')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function googleCalendarUrl(event: CalendarEvent): string {
  const fmt = (d: string) => formatIcsDate(d);
  const start = fmt(event.startDate);
  const end = fmt(event.endDate || defaultEndDate(event.startDate));
  const location = resolveLocation(event);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.name,
    dates: `${start}/${end}`,
    ...(event.description ? { details: event.description.slice(0, 500) } : {}),
    location,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
