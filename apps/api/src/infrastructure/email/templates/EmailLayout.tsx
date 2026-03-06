import * as React from 'react';
import { Body, Container, Head, Html, Preview, Section, Text, Link, Font } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface EmailLayoutProps {
  preview: string;
  banner?: { text: string; style: React.CSSProperties };
  children: React.ReactNode;
  footerText?: string;
  unsubscribeUrl?: string;
}

export function EmailLayout({ preview, banner, children, footerText, unsubscribeUrl }: EmailLayoutProps) {
  return (
    <Html>
      <Head>
        <Font fontFamily="Inter" fallbackFontFamily={['Helvetica', 'Arial', 'sans-serif']} webFont={{ url: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap', format: 'woff2' }} fontWeight={400} fontStyle="normal" />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          {/* ── Header ─────────────────────────────────────────── */}
          <Section style={styles.header}>
            <Text style={styles.logoText}>
              Donor<span style={styles.logoAccent}>Lens</span>
            </Text>
          </Section>

          {/* ── Category Banner ────────────────────────────────── */}
          {banner && (
            <Section style={banner.style}>
              <Text style={{ margin: 0, fontSize: '13px', fontWeight: 600, letterSpacing: '0.5px' }}>
                {banner.text}
              </Text>
            </Section>
          )}

          {/* ── Content ────────────────────────────────────────── */}
          <Section style={styles.content}>
            {children}
          </Section>

          {/* ── Footer ─────────────────────────────────────────── */}
          <Section style={styles.footerSection}>
            <Text style={styles.footerBrand}>DonorLens</Text>
            {footerText && <Text style={styles.footer}>{footerText}</Text>}
            <Text style={styles.footer}>
              Empowering nonprofits with modern fundraising tools.
            </Text>
            {unsubscribeUrl && (
              <Text style={styles.unsubscribeLink}>
                <Link href={unsubscribeUrl} style={{ color: '#94a3b8', textDecoration: 'underline' }}>
                  Unsubscribe from these emails
                </Link>
              </Text>
            )}
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
