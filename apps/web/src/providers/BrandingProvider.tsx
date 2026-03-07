'use client';

import { createContext, useContext, useEffect, useMemo } from 'react';

export interface ResolvedBranding {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: string;
  headerStyle: 'minimal' | 'banner' | 'hero';
  buttonStyle: 'rounded' | 'pill' | 'square';
  showPoweredBy: boolean;
  logoUrl?: string;
  faviconUrl?: string;
  coverImageUrl?: string;
  socialLinks?: { facebook?: string; twitter?: string; instagram?: string; linkedin?: string };
  thankYouMessage?: string;
  receiptMessage?: string;
}

export const SYSTEM_DEFAULTS: ResolvedBranding = {
  primaryColor: '#10b981',
  secondaryColor: '#8b5cf6',
  backgroundColor: '#0c1929',
  textColor: '#ffffff',
  fontFamily: 'Inter',
  headerStyle: 'banner',
  buttonStyle: 'rounded',
  showPoweredBy: true,
};

const BrandingContext = createContext<ResolvedBranding>(SYSTEM_DEFAULTS);

export function useBranding() {
  return useContext(BrandingContext);
}

function hexToHSL(hex: string): { h: number; s: number; l: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return { h: 0, s: 0, l: 0 };
  let r = parseInt(result[1], 16) / 255;
  let g = parseInt(result[2], 16) / 255;
  let b = parseInt(result[3], 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function adjustLightness(hex: string, amount: number): string {
  const { h, s, l } = hexToHSL(hex);
  return hslToHex(h, s, Math.max(0, Math.min(100, l + amount)));
}

interface BrandingProviderProps {
  branding?: Partial<ResolvedBranding>;
  children: React.ReactNode;
}

export function BrandingProvider({ branding, children }: BrandingProviderProps) {
  const resolved = useMemo(() => ({ ...SYSTEM_DEFAULTS, ...branding }), [branding]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', resolved.primaryColor);
    root.style.setProperty('--brand-primary-hover', adjustLightness(resolved.primaryColor, -10));
    root.style.setProperty('--brand-primary-light', adjustLightness(resolved.primaryColor, 20));
    root.style.setProperty('--brand-secondary', resolved.secondaryColor);
    root.style.setProperty('--brand-secondary-hover', adjustLightness(resolved.secondaryColor, -10));
    root.style.setProperty('--brand-bg', resolved.backgroundColor);
    root.style.setProperty('--brand-bg-light', adjustLightness(resolved.backgroundColor, 5));
    root.style.setProperty('--brand-text', resolved.textColor);
    root.style.setProperty('--brand-text-muted', adjustLightness(resolved.textColor, -30));
    root.style.setProperty('--brand-font', `'${resolved.fontFamily}', sans-serif`);

    const radius = resolved.buttonStyle === 'pill' ? '9999px' : resolved.buttonStyle === 'square' ? '4px' : '8px';
    root.style.setProperty('--brand-radius', radius);

    return () => {
      ['--brand-primary', '--brand-primary-hover', '--brand-primary-light',
       '--brand-secondary', '--brand-secondary-hover', '--brand-bg', '--brand-bg-light',
       '--brand-text', '--brand-text-muted', '--brand-font', '--brand-radius'
      ].forEach(v => root.style.removeProperty(v));
    };
  }, [resolved]);

  useEffect(() => {
    if (resolved.fontFamily && resolved.fontFamily !== 'Inter') {
      const link = document.createElement('link');
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(resolved.fontFamily)}:wght@400;500;600;700&display=swap`;
      link.rel = 'stylesheet';
      document.head.appendChild(link);
      return () => { document.head.removeChild(link); };
    }
  }, [resolved.fontFamily]);

  return (
    <BrandingContext.Provider value={resolved}>
      {children}
    </BrandingContext.Provider>
  );
}
