import type { Metadata } from 'next';
import EventPageClient from './EventPageClient';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

interface Props {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
}

function formatEventDateForMeta(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { orgSlug, eventSlug } = await params;

  try {
    const res = await fetch(`${API_URL}/public/events/${orgSlug}/${eventSlug}`, {
      next: { revalidate: 60 },
    } as RequestInit);
    if (!res.ok) return { title: 'Event — DonorLens' };
    const { data: event } = await res.json();

    const title = event.name;
    const datePart = event.startDate ? ` on ${formatEventDateForMeta(event.startDate)}` : '';
    const description =
      event.description?.slice(0, 160) || `${event.name}${datePart} — Register now`;
    const imageUrl = event.coverImageUrl;
    const url = `${APP_URL}/e/${orgSlug}/${eventSlug}`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url,
        siteName: 'DonorLens',
        type: 'website',
        ...(imageUrl
          ? { images: [{ url: imageUrl, width: 1200, height: 630, alt: title }] }
          : {}),
      },
      twitter: {
        card: imageUrl ? 'summary_large_image' : 'summary',
        title,
        description,
        ...(imageUrl ? { images: [imageUrl] } : {}),
      },
      robots: { index: true, follow: true },
    };
  } catch {
    return { title: 'Event — DonorLens' };
  }
}

export default async function PublicEventPage({ params }: Props) {
  const { orgSlug, eventSlug } = await params;
  return <EventPageClient orgSlug={orgSlug} eventSlug={eventSlug} />;
}
