import type { CSSProperties } from 'react';

// ─── Brand Tokens ────────────────────────────────────────────────────────────
export const brand = {
  primary: '#10b981',
  primaryDark: '#059669',
  primaryLight: '#d1fae5',
  accent: '#6366f1',
  accentLight: '#e0e7ff',
  navy: '#0f172a',
  navyLight: '#1e293b',
  slate: '#475569',
  slateMuted: '#64748b',
  slateLight: '#94a3b8',
  border: '#e2e8f0',
  borderLight: '#f1f5f9',
  surface: '#f8fafc',
  white: '#ffffff',
  success: '#10b981',
  successBg: '#ecfdf5',
  successBorder: '#a7f3d0',
  successText: '#065f46',
  warning: '#f59e0b',
  warningBg: '#fffbeb',
  warningBorder: '#fde68a',
  warningText: '#92400e',
  error: '#ef4444',
  errorBg: '#fef2f2',
  errorBorder: '#fecaca',
  errorText: '#991b1b',
  info: '#3b82f6',
  infoBg: '#eff6ff',
  infoBorder: '#bfdbfe',
  infoText: '#1e40af',
} as const;

// ─── Layout ──────────────────────────────────────────────────────────────────
export const body: CSSProperties = {
  backgroundColor: '#f1f5f9',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  margin: 0,
  padding: 0,
};

export const wrapper: CSSProperties = {
  maxWidth: '600px',
  margin: '0 auto',
  padding: '40px 20px',
};

export const header: CSSProperties = {
  textAlign: 'center' as const,
  padding: '32px 40px 24px',
  borderBottom: `1px solid ${brand.border}`,
};

export const logoText: CSSProperties = {
  fontSize: '24px',
  fontWeight: 800,
  color: brand.navy,
  letterSpacing: '-0.5px',
  margin: 0,
  lineHeight: 1,
};

export const logoAccent: CSSProperties = {
  color: brand.primary,
};

export const container: CSSProperties = {
  backgroundColor: brand.white,
  margin: '0 auto',
  borderRadius: '16px',
  maxWidth: '600px',
  border: `1px solid ${brand.border}`,
  overflow: 'hidden',
};

export const content: CSSProperties = {
  padding: '32px 40px',
};

// ─── Category Banners ────────────────────────────────────────────────────────
const bannerBase: CSSProperties = {
  padding: '16px 40px',
  textAlign: 'center' as const,
  fontSize: '13px',
  fontWeight: 600,
  letterSpacing: '0.5px',
  textTransform: 'uppercase' as const,
};

export const bannerSuccess: CSSProperties = {
  ...bannerBase,
  backgroundColor: brand.successBg,
  color: brand.successText,
  borderBottom: `1px solid ${brand.successBorder}`,
};

export const bannerWarning: CSSProperties = {
  ...bannerBase,
  backgroundColor: brand.warningBg,
  color: brand.warningText,
  borderBottom: `1px solid ${brand.warningBorder}`,
};

export const bannerError: CSSProperties = {
  ...bannerBase,
  backgroundColor: brand.errorBg,
  color: brand.errorText,
  borderBottom: `1px solid ${brand.errorBorder}`,
};

export const bannerInfo: CSSProperties = {
  ...bannerBase,
  backgroundColor: brand.infoBg,
  color: brand.infoText,
  borderBottom: `1px solid ${brand.infoBorder}`,
};

export const bannerNeutral: CSSProperties = {
  ...bannerBase,
  backgroundColor: brand.surface,
  color: brand.slate,
  borderBottom: `1px solid ${brand.border}`,
};

// ─── Typography ──────────────────────────────────────────────────────────────
export const heading: CSSProperties = {
  color: brand.navy,
  fontSize: '26px',
  fontWeight: 700,
  margin: '0 0 8px',
  lineHeight: 1.3,
  letterSpacing: '-0.3px',
};

export const subheading: CSSProperties = {
  color: brand.navyLight,
  fontSize: '18px',
  fontWeight: 600,
  margin: '24px 0 12px',
  lineHeight: 1.4,
};

export const greeting: CSSProperties = {
  color: brand.navyLight,
  fontSize: '16px',
  margin: '0 0 4px',
  lineHeight: 1.5,
};

export const paragraph: CSSProperties = {
  color: brand.slate,
  fontSize: '15px',
  lineHeight: 1.7,
  margin: '0 0 16px',
};

export const paragraphSmall: CSSProperties = {
  color: brand.slateMuted,
  fontSize: '13px',
  lineHeight: 1.6,
  margin: '0 0 12px',
};

export const label: CSSProperties = {
  color: brand.slateMuted,
  fontSize: '11px',
  fontWeight: 600,
  letterSpacing: '0.5px',
  textTransform: 'uppercase' as const,
  margin: '0 0 4px',
};

// ─── Hero Metric (big centered number) ──────────────────────────────────────
export const heroMetric: CSSProperties = {
  fontSize: '42px',
  fontWeight: 800,
  color: brand.primary,
  textAlign: 'center' as const,
  margin: '8px 0',
  lineHeight: 1.1,
  letterSpacing: '-1px',
};

export const heroLabel: CSSProperties = {
  fontSize: '13px',
  color: brand.slateMuted,
  textAlign: 'center' as const,
  textTransform: 'uppercase' as const,
  letterSpacing: '1px',
  fontWeight: 600,
  margin: '0 0 4px',
};

// ─── Buttons ─────────────────────────────────────────────────────────────────
export const button: CSSProperties = {
  backgroundColor: brand.primary,
  borderRadius: '10px',
  color: brand.white,
  display: 'inline-block',
  fontSize: '15px',
  fontWeight: 600,
  padding: '14px 32px',
  textAlign: 'center' as const,
  textDecoration: 'none',
  margin: '8px 0 24px',
  lineHeight: 1,
};

export const buttonCenter: CSSProperties = {
  textAlign: 'center' as const,
  margin: '8px 0 24px',
};

export const secondaryButton: CSSProperties = {
  ...button,
  backgroundColor: brand.accent,
};

export const outlineButton: CSSProperties = {
  ...button,
  backgroundColor: 'transparent',
  color: brand.primary,
  border: `2px solid ${brand.primary}`,
};

// ─── Dividers ────────────────────────────────────────────────────────────────
export const hr: CSSProperties = {
  borderColor: brand.border,
  borderStyle: 'solid',
  borderWidth: '1px 0 0 0',
  margin: '24px 0',
};

export const hrLight: CSSProperties = {
  borderColor: brand.borderLight,
  borderStyle: 'solid',
  borderWidth: '1px 0 0 0',
  margin: '16px 0',
};

// ─── Links ───────────────────────────────────────────────────────────────────
export const link: CSSProperties = {
  color: brand.primary,
  textDecoration: 'underline',
};

// ─── Alert Boxes ─────────────────────────────────────────────────────────────
const alertBase: CSSProperties = {
  borderRadius: '10px',
  padding: '16px 20px',
  margin: '16px 0',
  fontSize: '14px',
  lineHeight: 1.6,
};

export const infoBox: CSSProperties = {
  ...alertBase,
  backgroundColor: brand.infoBg,
  borderLeft: `4px solid ${brand.info}`,
  color: brand.infoText,
};

export const warningBox: CSSProperties = {
  ...alertBase,
  backgroundColor: brand.warningBg,
  borderLeft: `4px solid ${brand.warning}`,
  color: brand.warningText,
};

export const errorBox: CSSProperties = {
  ...alertBase,
  backgroundColor: brand.errorBg,
  borderLeft: `4px solid ${brand.error}`,
  color: brand.errorText,
};

export const successBox: CSSProperties = {
  ...alertBase,
  backgroundColor: brand.successBg,
  borderLeft: `4px solid ${brand.success}`,
  color: brand.successText,
};

// ─── Data Cards ──────────────────────────────────────────────────────────────
export const dataCard: CSSProperties = {
  backgroundColor: brand.surface,
  border: `1px solid ${brand.border}`,
  borderRadius: '12px',
  padding: '24px',
  margin: '16px 0',
};

export const receiptBox: CSSProperties = {
  ...dataCard,
};

// ─── Table Styles ────────────────────────────────────────────────────────────
export const table: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse' as const,
};

export const tableLabel: CSSProperties = {
  color: brand.slateMuted,
  fontSize: '13px',
  padding: '8px 12px 8px 0',
  verticalAlign: 'middle' as const,
  width: '40%',
  borderBottom: `1px solid ${brand.borderLight}`,
};

export const tableValue: CSSProperties = {
  color: brand.navyLight,
  fontSize: '14px',
  fontWeight: 500,
  padding: '8px 0',
  verticalAlign: 'middle' as const,
  borderBottom: `1px solid ${brand.borderLight}`,
};

export const tableHeaderCell: CSSProperties = {
  color: brand.slateMuted,
  fontSize: '11px',
  fontWeight: 600,
  letterSpacing: '0.5px',
  textTransform: 'uppercase' as const,
  padding: '8px 12px 8px 0',
  textAlign: 'left' as const,
  borderBottom: `2px solid ${brand.border}`,
};

// ─── Stat Grid (for KPI rows) ────────────────────────────────────────────────
export const statGrid: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse' as const,
  margin: '16px 0',
};

export const statCell: CSSProperties = {
  textAlign: 'center' as const,
  padding: '16px 8px',
  width: '33.33%',
};

export const statValue: CSSProperties = {
  fontSize: '24px',
  fontWeight: 700,
  color: brand.navy,
  lineHeight: 1.2,
};

export const statLabel: CSSProperties = {
  fontSize: '11px',
  color: brand.slateMuted,
  textTransform: 'uppercase' as const,
  letterSpacing: '0.5px',
  fontWeight: 600,
  marginTop: '4px',
};

// ─── Tax Notice ──────────────────────────────────────────────────────────────
export const taxNotice: CSSProperties = {
  color: brand.slateMuted,
  fontSize: '12px',
  lineHeight: 1.7,
  margin: '0 0 8px',
  fontStyle: 'italic' as const,
};

// ─── Footer ──────────────────────────────────────────────────────────────────
export const footerSection: CSSProperties = {
  padding: '24px 40px',
  backgroundColor: brand.surface,
  borderTop: `1px solid ${brand.border}`,
  textAlign: 'center' as const,
};

export const footer: CSSProperties = {
  color: brand.slateLight,
  fontSize: '12px',
  margin: '0 0 4px',
  textAlign: 'center' as const,
  lineHeight: 1.6,
};

export const footerBrand: CSSProperties = {
  color: brand.slateMuted,
  fontSize: '12px',
  fontWeight: 600,
  margin: '0 0 8px',
  textAlign: 'center' as const,
};

export const unsubscribeLink: CSSProperties = {
  color: brand.slateLight,
  fontSize: '11px',
  textAlign: 'center' as const,
  margin: '8px 0 0',
};

// ─── Badge ───────────────────────────────────────────────────────────────────
export const badge: CSSProperties = {
  display: 'inline-block',
  backgroundColor: brand.primaryLight,
  color: brand.primaryDark,
  fontSize: '12px',
  fontWeight: 600,
  padding: '4px 12px',
  borderRadius: '100px',
  letterSpacing: '0.3px',
};

export const badgeAccent: CSSProperties = {
  ...badge,
  backgroundColor: brand.accentLight,
  color: brand.accent,
};
