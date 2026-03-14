import type { Metadata } from 'next';
import CampaignPageClient from './CampaignPageClient';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

interface Props {
  params: Promise<{ orgSlug: string; slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { orgSlug, slug } = await params;

  try {
    const res = await fetch(`${API_URL}/public/campaigns/${orgSlug}/${slug}`, {
      next: { revalidate: 60 },
    } as RequestInit);
    if (!res.ok) return { title: 'Campaign — DonorLens' };
    const { data: campaign } = await res.json();

    const title = campaign.name;
    const description =
      campaign.description?.slice(0, 160) || `Support ${campaign.name} — donate today`;
    const imageUrl = campaign.imageUrl || campaign.image_url || campaign.branding?.coverImageUrl;
    const url = `${APP_URL}/c/${orgSlug}/${slug}`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url,
        siteName: 'DonorLens',
        type: 'website',
        ...(imageUrl ? { images: [{ url: imageUrl, width: 1200, height: 630, alt: title }] } : {}),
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
    return { title: 'Campaign — DonorLens' };
  }
}

export default async function PublicCampaignPage({ params }: Props) {
  const { orgSlug, slug } = await params;
  return <CampaignPageClient orgSlug={orgSlug} slug={slug} />;
}
