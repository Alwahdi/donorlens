'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@dl/ui/components/ui/dialog';
import { Button } from '@dl/ui/components/ui/button';
import { Check, Copy, Mail } from 'lucide-react';
import { toast } from 'sonner';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ShareableCampaign {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  goalAmount?: number;
  raisedAmount?: number;
  donorCount?: number;
  startDate?: string;
  endDate?: string;
}

interface ShareCampaignDialogProps {
  open: boolean;
  onClose: () => void;
  campaign: ShareableCampaign;
  orgSlug?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildPublicUrl(campaign: ShareableCampaign, orgSlug?: string): string {
  const base =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const segment = campaign.slug ?? campaign.id;
  const params = new URLSearchParams();

  params.set('n', campaign.name);
  if (campaign.description) params.set('d', campaign.description);
  if (campaign.goalAmount) params.set('g', String(campaign.goalAmount));
  if (campaign.raisedAmount) params.set('r', String(campaign.raisedAmount));
  if (campaign.donorCount) params.set('dc', String(campaign.donorCount));
  if (campaign.startDate) params.set('s', campaign.startDate);
  if (campaign.endDate) params.set('e', campaign.endDate);

  return `${base}/c/${orgSlug}/${segment}?${params.toString()}`;
}

function openShareWindow(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer,width=600,height=480');
}

// ─── Social button ────────────────────────────────────────────────────────────

function SocialButton({
  label,
  icon,
  onClick,
  href,
}: {
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
  href?: string;
}) {
  const cls =
    'flex flex-col items-center gap-1.5 rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-[11px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground cursor-pointer';

  if (href) {
    return (
      <a href={href} className={cls} target="_blank" rel="noopener noreferrer">
        {icon}
        {label}
      </a>
    );
  }

  return (
    <button type="button" className={cls} onClick={onClick}>
      {icon}
      {label}
    </button>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ShareCampaignDialog({
  open,
  onClose,
  campaign,
  orgSlug,
}: ShareCampaignDialogProps) {
  const [copied, setCopied] = useState(false);

  const publicUrl = buildPublicUrl(campaign, orgSlug);
  const encodedUrl = encodeURIComponent(publicUrl);
  const encodedName = encodeURIComponent(campaign.name);

  function handleCopy() {
    navigator.clipboard
      .writeText(publicUrl)
      .then(() => {
        setCopied(true);
        toast.success('Link copied to clipboard');
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => toast.error('Could not copy link'));
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[15px]">Share Campaign</DialogTitle>
          <DialogDescription className="text-[12px]">
            Anyone with this link can view{' '}
            <span className="font-medium text-foreground">{campaign.name}</span> and donate.
          </DialogDescription>
        </DialogHeader>

        {/* ── Link row ───────────────────────────────────────────────────────── */}
        <div className="mt-1 flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 pl-3 pr-1 py-1">
          <span className="flex-1 truncate text-[12px] text-muted-foreground font-mono">
            {publicUrl}
          </span>
          <Button
            size="sm"
            variant={copied ? 'default' : 'outline'}
            className="h-7 shrink-0 gap-1.5 text-[12px]"
            onClick={handleCopy}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </Button>
        </div>

        {/* ── Social share ───────────────────────────────────────────────────── */}
        <div className="mt-3">
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Share via
          </p>
          <div className="grid grid-cols-4 gap-2">
            {/* Twitter / X */}
            <SocialButton
              label="X / Twitter"
              onClick={() =>
                openShareWindow(`https://x.com/intent/tweet?url=${encodedUrl}&text=${encodedName}`)
              }
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.747l7.73-8.835L1.254 2.25H8.08l4.26 5.632 5.904-5.632Zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              }
            />

            {/* Facebook */}
            <SocialButton
              label="Facebook"
              onClick={() =>
                openShareWindow(`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`)
              }
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              }
            />

            {/* LinkedIn */}
            <SocialButton
              label="LinkedIn"
              onClick={() =>
                openShareWindow(`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`)
              }
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                </svg>
              }
            />

            {/* Email */}
            <SocialButton
              label="Email"
              href={`mailto:?subject=${encodedName}&body=${encodeURIComponent(`Support this campaign: ${publicUrl}`)}`}
              icon={<Mail className="h-5 w-5" />}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
