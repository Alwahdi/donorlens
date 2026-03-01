import type { CSSProperties } from 'react';

export const body: CSSProperties = {
  backgroundColor: '#f1f5f9',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
};

export const container: CSSProperties = {
  backgroundColor: '#ffffff',
  margin: '40px auto',
  padding: '40px',
  borderRadius: '12px',
  maxWidth: '560px',
};

export const heading: CSSProperties = {
  color: '#0f172a',
  fontSize: '28px',
  fontWeight: 700,
  margin: '0 0 24px',
};

export const subheading: CSSProperties = {
  color: '#1e293b',
  fontSize: '20px',
  fontWeight: 600,
  margin: '0 0 16px',
};

export const greeting: CSSProperties = {
  color: '#1e293b',
  fontSize: '16px',
  margin: '0 0 8px',
};

export const paragraph: CSSProperties = {
  color: '#475569',
  fontSize: '15px',
  lineHeight: '1.6',
  margin: '0 0 16px',
};

export const button: CSSProperties = {
  backgroundColor: '#10b981',
  borderRadius: '8px',
  color: '#ffffff',
  display: 'block',
  fontSize: '15px',
  fontWeight: 600,
  padding: '12px 24px',
  textAlign: 'center',
  textDecoration: 'none',
  margin: '24px 0',
};

export const secondaryButton: CSSProperties = {
  ...button,
  backgroundColor: '#6366f1',
};

export const hr: CSSProperties = {
  borderColor: '#e2e8f0',
  margin: '24px 0',
};

export const footer: CSSProperties = {
  color: '#94a3b8',
  fontSize: '12px',
  margin: 0,
};

export const link: CSSProperties = {
  color: '#10b981',
};

// Alert boxes
const alertBase: CSSProperties = {
  borderRadius: '8px',
  padding: '16px 20px',
  margin: '16px 0',
  fontSize: '14px',
  lineHeight: '1.5',
};

export const infoBox: CSSProperties = {
  ...alertBase,
  backgroundColor: '#eff6ff',
  border: '1px solid #bfdbfe',
  color: '#1e40af',
};

export const warningBox: CSSProperties = {
  ...alertBase,
  backgroundColor: '#fffbeb',
  border: '1px solid #fde68a',
  color: '#92400e',
};

export const errorBox: CSSProperties = {
  ...alertBase,
  backgroundColor: '#fef2f2',
  border: '1px solid #fecaca',
  color: '#991b1b',
};

export const successBox: CSSProperties = {
  ...alertBase,
  backgroundColor: '#f0fdf4',
  border: '1px solid #bbf7d0',
  color: '#166534',
};

// Table styles (for receipt-like layouts)
export const table: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
};

export const tableRow: CSSProperties = {};

export const tableLabel: CSSProperties = {
  color: '#64748b',
  fontSize: '13px',
  padding: '6px 12px 6px 0',
  verticalAlign: 'middle',
  width: '40%',
};

export const tableValue: CSSProperties = {
  color: '#1e293b',
  fontSize: '14px',
  fontWeight: 500,
  padding: '6px 0',
  verticalAlign: 'middle',
};

export const receiptBox: CSSProperties = {
  backgroundColor: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  padding: '20px',
  margin: '0 0 24px',
};

export const taxNotice: CSSProperties = {
  color: '#64748b',
  fontSize: '12px',
  lineHeight: '1.6',
  margin: '0 0 8px',
};

export const unsubscribeLink: CSSProperties = {
  color: '#94a3b8',
  fontSize: '11px',
  textAlign: 'center',
  margin: '16px 0 0',
};
