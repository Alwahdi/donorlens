'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Palette,
  Image,
  Type,
  Layout,
  Share2,
  MessageSquare,
  Settings2,
  RotateCcw,
  ArrowLeft,
  Eye,
} from 'lucide-react';
import { toast } from 'sonner';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Separator } from '@dl/ui/components/ui/separator';
import { Switch } from '@dl/ui/components/ui/switch';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { cn } from '@dl/ui/lib/utils';
import { AgentDots } from '@/components/ui/agent-loader';
import { ContentAssistButton } from '@/components/content-assist';
import { containerVariants, itemVariants } from '@/lib/motion';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface OrgBranding {
  primaryColor?: string;
  secondaryColor?: string;
  backgroundColor?: string;
  textColor?: string;
  fontFamily?: string;
  logoUrl?: string;
  faviconUrl?: string;
  coverImageUrl?: string;
  headerStyle?: 'minimal' | 'banner' | 'hero';
  buttonStyle?: 'rounded' | 'pill' | 'square';
  showPoweredBy?: boolean;
  socialLinks?: {
    facebook?: string;
    twitter?: string;
    instagram?: string;
    linkedin?: string;
  };
  thankYouMessage?: string;
  receiptMessage?: string;
}

const DEFAULT_BRANDING: OrgBranding = {
  primaryColor: '#6366f1',
  secondaryColor: '#8b5cf6',
  backgroundColor: '#ffffff',
  textColor: '#1f2937',
  fontFamily: 'Inter',
  logoUrl: '',
  faviconUrl: '',
  coverImageUrl: '',
  headerStyle: 'minimal',
  buttonStyle: 'rounded',
  showPoweredBy: true,
  socialLinks: { facebook: '', twitter: '', instagram: '', linkedin: '' },
  thankYouMessage: '',
  receiptMessage: '',
};

const FONT_OPTIONS = [
  'Inter',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Playfair Display',
  'Merriweather',
  'Poppins',
  'Nunito',
  'Source Sans Pro',
] as const;

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

async function fetchBranding(): Promise<OrgBranding> {
  const res = await fetch(`${API_BASE_URL}/api/branding`, { credentials: 'include' });
  if (!res.ok) {
    if (res.status === 404) return { ...DEFAULT_BRANDING };
    throw new Error('Failed to load branding');
  }
  const json = await res.json();
  return json.data ?? json;
}

async function saveBranding(data: OrgBranding): Promise<OrgBranding> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const csrf = getCsrfToken();
  if (csrf) headers['x-csrf-token'] = csrf;

  const res = await fetch(`${API_BASE_URL}/api/branding`, {
    method: 'PUT',
    headers,
    credentials: 'include',
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Failed to save branding' }));
    throw new Error(err.message || 'Failed to save branding');
  }
  const json = await res.json();
  return json.data ?? json;
}

const brandingKeys = { all: ['branding'] as const };

// ---------------------------------------------------------------------------
// Color Picker Field
// ---------------------------------------------------------------------------

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <div className="relative">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="h-9 w-9 cursor-pointer rounded-md border border-input p-0.5"
          />
        </div>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#000000"
          className="w-28 font-mono text-sm"
        />
        <div
          className="h-9 w-9 rounded-md border border-input shrink-0"
          style={{ backgroundColor: value }}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Header Style Card
// ---------------------------------------------------------------------------

function HeaderStyleCard({
  style,
  selected,
  onClick,
}: {
  style: 'minimal' | 'banner' | 'hero';
  selected: boolean;
  onClick: () => void;
}) {
  const configs = {
    minimal: {
      label: 'Minimal',
      desc: 'Clean logo + nav bar',
      icon: (
        <svg viewBox="0 0 120 60" className="w-full h-auto">
          <rect width="120" height="60" fill="#f8fafc" rx="4" />
          <rect x="8" y="20" width="24" height="8" rx="2" fill="#94a3b8" />
          <rect x="40" y="22" width="16" height="4" rx="1" fill="#cbd5e1" />
          <rect x="60" y="22" width="16" height="4" rx="1" fill="#cbd5e1" />
          <rect x="80" y="22" width="16" height="4" rx="1" fill="#cbd5e1" />
          <line x1="0" y1="36" x2="120" y2="36" stroke="#e2e8f0" strokeWidth="1" />
        </svg>
      ),
    },
    banner: {
      label: 'Banner',
      desc: 'Full-width colored header',
      icon: (
        <svg viewBox="0 0 120 60" className="w-full h-auto">
          <rect width="120" height="60" fill="#f8fafc" rx="4" />
          <rect width="120" height="28" fill="#6366f1" rx="4" />
          <rect x="8" y="8" width="24" height="8" rx="2" fill="#fff" opacity="0.9" />
          <rect x="60" y="10" width="16" height="4" rx="1" fill="#fff" opacity="0.6" />
          <rect x="80" y="10" width="16" height="4" rx="1" fill="#fff" opacity="0.6" />
        </svg>
      ),
    },
    hero: {
      label: 'Hero',
      desc: 'Large header with cover image',
      icon: (
        <svg viewBox="0 0 120 60" className="w-full h-auto">
          <rect width="120" height="60" fill="#f8fafc" rx="4" />
          <rect width="120" height="40" fill="#6366f1" rx="4" />
          <rect x="30" y="10" width="60" height="8" rx="2" fill="#fff" opacity="0.9" />
          <rect x="40" y="24" width="40" height="6" rx="3" fill="#fff" opacity="0.6" />
        </svg>
      ),
    },
  };

  const cfg = configs[style];

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-center gap-2 rounded-xl border-2 p-3 transition-all hover:border-primary/50',
        selected ? 'border-primary bg-primary/5' : 'border-input bg-card'
      )}
    >
      <div className="w-full overflow-hidden rounded-md">{cfg.icon}</div>
      <div className="text-center">
        <p className="text-sm font-medium">{cfg.label}</p>
        <p className="text-xs text-muted-foreground">{cfg.desc}</p>
      </div>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Button Style Card
// ---------------------------------------------------------------------------

function ButtonStyleCard({
  style,
  selected,
  onClick,
  primaryColor,
}: {
  style: 'rounded' | 'pill' | 'square';
  selected: boolean;
  onClick: () => void;
  primaryColor: string;
}) {
  const radiusMap = { rounded: '0.5rem', pill: '9999px', square: '0' };
  const labels = { rounded: 'Rounded', pill: 'Pill', square: 'Square' };

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-center gap-3 rounded-xl border-2 p-4 transition-all hover:border-primary/50',
        selected ? 'border-primary bg-primary/5' : 'border-input bg-card'
      )}
    >
      <div
        className="px-6 py-2 text-sm font-medium text-white"
        style={{ backgroundColor: primaryColor, borderRadius: radiusMap[style] }}
      >
        Donate Now
      </div>
      <p className="text-sm font-medium">{labels[style]}</p>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Live Preview
// ---------------------------------------------------------------------------

function LivePreview({ branding }: { branding: OrgBranding }) {
  const radiusMap = { rounded: '0.5rem', pill: '9999px', square: '0' };
  const btnRadius = radiusMap[branding.buttonStyle ?? 'rounded'];
  const fontLink = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(branding.fontFamily ?? 'Inter')}:wght@400;600&display=swap`;

  return (
    <div className="sticky top-24">
      <div className="flex items-center gap-2 mb-3">
        <Eye className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium text-muted-foreground">Live Preview</span>
      </div>

      <link rel="stylesheet" href={fontLink} />

      <div
        className="rounded-xl border overflow-hidden shadow-sm"
        style={{
          backgroundColor: branding.backgroundColor,
          fontFamily: `"${branding.fontFamily}", sans-serif`,
        }}
      >
        {/* Header */}
        <div
          className={cn(
            'relative',
            branding.headerStyle === 'hero'
              ? 'h-36'
              : branding.headerStyle === 'banner'
                ? 'h-20'
                : 'h-14'
          )}
          style={{
            backgroundColor:
              branding.headerStyle === 'minimal' ? branding.backgroundColor : branding.primaryColor,
            backgroundImage:
              branding.coverImageUrl && branding.headerStyle === 'hero'
                ? `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url(${branding.coverImageUrl})`
                : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <div className="flex items-center gap-3 px-4 py-3">
            {branding.logoUrl ? (
              <img
                src={branding.logoUrl}
                alt="Logo"
                className="h-8 w-8 rounded object-cover"
                onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <div
                className="h-8 w-8 rounded flex items-center justify-center text-xs font-bold text-white"
                style={{ backgroundColor: branding.secondaryColor }}
              >
                ORG
              </div>
            )}
            <span
              className={cn(
                'text-sm font-semibold',
                branding.headerStyle === 'minimal' ? '' : 'text-white'
              )}
              style={branding.headerStyle === 'minimal' ? { color: branding.textColor } : undefined}
            >
              Your Organization
            </span>
          </div>
          {branding.headerStyle === 'hero' && (
            <div className="absolute bottom-4 left-4">
              <p className="text-lg font-bold text-white drop-shadow">Support Our Mission</p>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          <p className="text-sm font-semibold" style={{ color: branding.textColor }}>
            Make a Donation
          </p>
          <p className="text-xs" style={{ color: branding.textColor, opacity: 0.7 }}>
            Every contribution makes a difference. Thank you for your generosity.
          </p>

          {/* Amount buttons */}
          <div className="flex gap-2">
            {['$25', '$50', '$100'].map((amt) => (
              <div
                key={amt}
                className="flex-1 text-center py-1.5 text-xs font-medium border rounded-md"
                style={{
                  borderColor: branding.primaryColor,
                  color: branding.primaryColor,
                }}
              >
                {amt}
              </div>
            ))}
          </div>

          {/* CTA */}
          <button
            className="w-full py-2 text-sm font-semibold text-white"
            style={{
              backgroundColor: branding.primaryColor,
              borderRadius: btnRadius,
            }}
          >
            Donate Now
          </button>

          {branding.showPoweredBy && (
            <p className="text-center text-[10px] text-muted-foreground pt-1">
              Powered by DonorLens
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

export default function BrandingSettingsPage() {
  const queryClient = useQueryClient();

  const { data: serverBranding, isLoading } = useQuery({
    queryKey: brandingKeys.all,
    queryFn: fetchBranding,
    staleTime: 60_000,
  });

  const [branding, setBranding] = useState<OrgBranding>({ ...DEFAULT_BRANDING });
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (serverBranding) {
      setBranding({
        ...DEFAULT_BRANDING,
        ...serverBranding,
        socialLinks: { ...DEFAULT_BRANDING.socialLinks, ...serverBranding.socialLinks },
      });
    }
  }, [serverBranding]);

  const update = useCallback((patch: Partial<OrgBranding>) => {
    setBranding((prev: OrgBranding) => ({ ...prev, ...patch }));
    setDirty(true);
  }, []);

  const updateSocial = useCallback((key: string, value: string) => {
    setBranding((prev: OrgBranding) => ({
      ...prev,
      socialLinks: { ...prev.socialLinks, [key]: value },
    }));
    setDirty(true);
  }, []);

  const saveMutation = useMutation({
    mutationFn: saveBranding,
    onSuccess: (data: OrgBranding) => {
      queryClient.setQueryData(brandingKeys.all, data);
      setDirty(false);
      toast.success('Branding settings saved');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to save branding'),
  });

  function handleReset() {
    setBranding({ ...DEFAULT_BRANDING });
    setDirty(true);
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <motion.div
      className="p-6 lg:p-8 space-y-6 max-w-7xl"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div
        variants={itemVariants}
        className="flex items-start justify-between gap-4 flex-wrap"
      >
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/dashboard/settings"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <Palette className="h-5 w-5 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">Branding</h1>
          </div>
          <p className="text-muted-foreground mt-1">
            Customize how your organization appears on donation pages, receipts, and public links.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleReset} disabled={saveMutation.isPending}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset to Defaults
          </Button>
          <Button
            onClick={() => saveMutation.mutate(branding)}
            disabled={saveMutation.isPending || !dirty}
          >
            {saveMutation.isPending && <AgentDots size="sm" />}
            Save Changes
          </Button>
        </div>
      </motion.div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form (left 2/3) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Section 1: Logo & Images */}
          <motion.div variants={itemVariants} className="border rounded-xl p-6 bg-card space-y-5">
            <div className="flex items-center gap-2">
              <Image className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Logo &amp; Images</h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="logo-url">Logo URL</Label>
                <Input
                  id="logo-url"
                  value={branding.logoUrl ?? ''}
                  onChange={(e) => update({ logoUrl: e.target.value })}
                  placeholder="https://example.com/logo.png"
                />
                {branding.logoUrl && (
                  <div className="mt-2 h-12 w-12 rounded border overflow-hidden bg-muted">
                    <img
                      src={branding.logoUrl}
                      alt="Logo preview"
                      className="h-full w-full object-cover"
                      onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="favicon-url">Favicon URL</Label>
                <Input
                  id="favicon-url"
                  value={branding.faviconUrl ?? ''}
                  onChange={(e) => update({ faviconUrl: e.target.value })}
                  placeholder="https://example.com/favicon.ico"
                />
                {branding.faviconUrl && (
                  <div className="mt-2 h-8 w-8 rounded border overflow-hidden bg-muted">
                    <img
                      src={branding.faviconUrl}
                      alt="Favicon preview"
                      className="h-full w-full object-cover"
                      onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cover-url">Default Cover Image URL</Label>
              <Input
                id="cover-url"
                value={branding.coverImageUrl ?? ''}
                onChange={(e) => update({ coverImageUrl: e.target.value })}
                placeholder="https://example.com/cover.jpg"
              />
              {branding.coverImageUrl && (
                <div className="mt-2 h-24 w-full max-w-sm rounded border overflow-hidden bg-muted">
                  <img
                    src={branding.coverImageUrl}
                    alt="Cover preview"
                    className="h-full w-full object-cover"
                    onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
              )}
            </div>
          </motion.div>

          {/* Section 2: Color Palette */}
          <motion.div variants={itemVariants} className="border rounded-xl p-6 bg-card space-y-5">
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Color Palette</h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <ColorField
                label="Primary Color"
                value={branding.primaryColor ?? '#6366f1'}
                onChange={(v) => update({ primaryColor: v })}
              />
              <ColorField
                label="Secondary Color"
                value={branding.secondaryColor ?? '#8b5cf6'}
                onChange={(v) => update({ secondaryColor: v })}
              />
              <ColorField
                label="Background Color"
                value={branding.backgroundColor ?? '#ffffff'}
                onChange={(v) => update({ backgroundColor: v })}
              />
              <ColorField
                label="Text Color"
                value={branding.textColor ?? '#1f2937'}
                onChange={(v) => update({ textColor: v })}
              />
            </div>
          </motion.div>

          {/* Section 3: Typography */}
          <motion.div variants={itemVariants} className="border rounded-xl p-6 bg-card space-y-5">
            <div className="flex items-center gap-2">
              <Type className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Typography</h2>
            </div>

            <div className="space-y-3">
              <Label>Font Family</Label>
              <Select
                value={branding.fontFamily ?? 'Inter'}
                onValueChange={(v) => update({ fontFamily: v })}
              >
                <SelectTrigger className="w-full max-w-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FONT_OPTIONS.map((font) => (
                    <SelectItem key={font} value={font}>
                      {font}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div
                className="mt-3 rounded-lg border bg-muted/50 p-4"
                style={{ fontFamily: `"${branding.fontFamily}", sans-serif` }}
              >
                <p className="text-lg font-semibold" style={{ color: branding.textColor }}>
                  The quick brown fox jumps over the lazy dog
                </p>
                <p className="text-sm mt-1" style={{ color: branding.textColor, opacity: 0.7 }}>
                  ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
                </p>
              </div>
            </div>
          </motion.div>

          {/* Section 4: Layout Options */}
          <motion.div variants={itemVariants} className="border rounded-xl p-6 bg-card space-y-5">
            <div className="flex items-center gap-2">
              <Layout className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Layout Options</h2>
            </div>

            <div className="space-y-4">
              <div>
                <Label className="mb-3 block">Header Style</Label>
                <div className="grid grid-cols-3 gap-3">
                  {(['minimal', 'banner', 'hero'] as const).map((style) => (
                    <HeaderStyleCard
                      key={style}
                      style={style}
                      selected={branding.headerStyle === style}
                      onClick={() => update({ headerStyle: style })}
                    />
                  ))}
                </div>
              </div>

              <Separator />

              <div>
                <Label className="mb-3 block">Button Style</Label>
                <div className="grid grid-cols-3 gap-3">
                  {(['rounded', 'pill', 'square'] as const).map((style) => (
                    <ButtonStyleCard
                      key={style}
                      style={style}
                      selected={branding.buttonStyle === style}
                      onClick={() => update({ buttonStyle: style })}
                      primaryColor={branding.primaryColor ?? '#6366f1'}
                    />
                  ))}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Section 5: Social Links */}
          <motion.div variants={itemVariants} className="border rounded-xl p-6 bg-card space-y-5">
            <div className="flex items-center gap-2">
              <Share2 className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Social Links</h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {[
                { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/yourorg' },
                { key: 'twitter', label: 'Twitter / X', placeholder: 'https://x.com/yourorg' },
                {
                  key: 'instagram',
                  label: 'Instagram',
                  placeholder: 'https://instagram.com/yourorg',
                },
                {
                  key: 'linkedin',
                  label: 'LinkedIn',
                  placeholder: 'https://linkedin.com/company/yourorg',
                },
              ].map(({ key, label, placeholder }) => (
                <div key={key} className="space-y-2">
                  <Label htmlFor={`social-${key}`}>{label}</Label>
                  <Input
                    id={`social-${key}`}
                    value={(branding.socialLinks as Record<string, string>)?.[key] ?? ''}
                    onChange={(e) => updateSocial(key, e.target.value)}
                    placeholder={placeholder}
                  />
                </div>
              ))}
            </div>
          </motion.div>

          {/* Section 6: Custom Messages */}
          <motion.div variants={itemVariants} className="border rounded-xl p-6 bg-card space-y-5">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Custom Messages</h2>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="thank-you">Thank You Message</Label>
                  <ContentAssistButton
                    recipeId="branding-thank-you"
                    context={{ orgName: 'Our Organization' }}
                    onAccept={(text) => update({ thankYouMessage: text })}
                  />
                </div>
                <Textarea
                  id="thank-you"
                  value={branding.thankYouMessage ?? ''}
                  onChange={(e) => update({ thankYouMessage: e.target.value })}
                  placeholder="Shown to donors after a successful donation..."
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="receipt-msg">Receipt Message</Label>
                  <ContentAssistButton
                    recipeId="branding-receipt"
                    context={{
                      orgName: 'Our Organization',
                      amount: '{{amount}}',
                      date: '{{date}}',
                    }}
                    onAccept={(text) => update({ receiptMessage: text })}
                  />
                </div>
                <Textarea
                  id="receipt-msg"
                  value={branding.receiptMessage ?? ''}
                  onChange={(e) => update({ receiptMessage: e.target.value })}
                  placeholder="Included in donation receipt emails..."
                  rows={3}
                />
              </div>
            </div>
          </motion.div>

          {/* Section 7: Advanced */}
          <motion.div variants={itemVariants} className="border rounded-xl p-6 bg-card space-y-5">
            <div className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Advanced</h2>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Show &quot;Powered by DonorLens&quot;</p>
                <p className="text-xs text-muted-foreground">
                  Display attribution on public donation pages
                </p>
              </div>
              <Switch
                checked={branding.showPoweredBy ?? true}
                onCheckedChange={(checked) => update({ showPoweredBy: checked })}
              />
            </div>
          </motion.div>

          {/* Bottom save bar (mobile) */}
          <motion.div variants={itemVariants} className="flex justify-end gap-2 lg:hidden pb-4">
            <Button variant="outline" onClick={handleReset} disabled={saveMutation.isPending}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Reset
            </Button>
            <Button
              onClick={() => saveMutation.mutate(branding)}
              disabled={saveMutation.isPending || !dirty}
            >
              {saveMutation.isPending && <AgentDots size="sm" />}
              Save Changes
            </Button>
          </motion.div>
        </div>

        {/* Preview (right 1/3) */}
        <motion.div variants={itemVariants} className="hidden lg:block">
          <LivePreview branding={branding} />
        </motion.div>
      </div>
    </motion.div>
  );
}
