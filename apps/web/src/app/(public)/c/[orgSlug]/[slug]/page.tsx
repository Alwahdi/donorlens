import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CampaignPageClient from './CampaignPageClient';
import type { CampaignData } from './CampaignPageClient';

const API_URL = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export const revalidate = 60;

interface Props {
  params: Promise<{ orgSlug: string; slug: string }>;
}

async function fetchCampaign(orgSlug: string, slug: string): Promise<CampaignData | null> {
  try {
    const res = await fetch(`${API_URL}/public/campaigns/${orgSlug}/${slug}`, {
      next: { revalidate: 60 },
    } as RequestInit);
    if (!res.ok) return null;
    const { data: raw } = await res.json();
    if (!raw) return null;
    return {
      name: raw.name,
      slug: raw.slug,
      description: raw.description,
      goalAmount: Number(raw.goalAmount) || undefined,
      raisedAmount: Number(raw.raisedAmount) || undefined,
      donorCount: raw.donorCount,
      startDate: raw.startDate,
      endDate: raw.endDate,
      imageUrl: raw.imageUrl || raw.image_url || raw.branding?.coverImageUrl,
      orgName: raw.orgName,
      orgLogo: raw.orgLogo,
      isVerified: raw.isVerified,
      ein: raw.ein,
      donationTiers: raw.donationTiers ?? null,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { orgSlug, slug } = await params;
  const campaign = await fetchCampaign(orgSlug, slug);

  if (!campaign) return { title: 'Campaign — DonorLens' };

  const title = campaign.name;
  const description =
    campaign.description?.slice(0, 160) || `Support ${campaign.name} — donate today`;
  const imageUrl = campaign.imageUrl;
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
}

export default async function PublicCampaignPage({ params }: Props) {
  const { orgSlug, slug } = await params;
  const campaign = await fetchCampaign(orgSlug, slug);

  if (!campaign) {
    notFound();
  }

  return <CampaignPageClient orgSlug={orgSlug} slug={slug} initialCampaign={campaign} />;
}
