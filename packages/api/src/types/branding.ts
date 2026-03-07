export interface OrgBranding {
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

export interface BrandingOverrides {
  primaryColor?: string;
  secondaryColor?: string;
  backgroundColor?: string;
  textColor?: string;
  coverImageUrl?: string;
  headerStyle?: 'minimal' | 'banner' | 'hero';
  buttonStyle?: 'rounded' | 'pill' | 'square';
  thankYouMessage?: string;
}

export interface ResolvedBranding extends Required<Pick<OrgBranding,
  'primaryColor' | 'secondaryColor' | 'backgroundColor' | 'textColor' | 'fontFamily' | 'headerStyle' | 'buttonStyle' | 'showPoweredBy'
>> {
  logoUrl?: string;
  faviconUrl?: string;
  coverImageUrl?: string;
  socialLinks?: OrgBranding['socialLinks'];
  thankYouMessage?: string;
  receiptMessage?: string;
}
