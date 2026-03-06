import * as React from 'react';
import { Button, Hr, Section, Text } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface WelcomeEmailProps {
  name: string;
  loginUrl: string;
  organizationName?: string;
}

const featureIcon: React.CSSProperties = {
  fontSize: '28px',
  lineHeight: 1,
  marginBottom: '8px',
};

const featureCard: React.CSSProperties = {
  backgroundColor: styles.brand.surface,
  border: `1px solid ${styles.brand.border}`,
  borderRadius: '12px',
  padding: '20px 24px',
  marginBottom: '12px',
};

const featureTitle: React.CSSProperties = {
  color: styles.brand.navy,
  fontSize: '15px',
  fontWeight: 600,
  margin: '0 0 4px',
  lineHeight: 1.3,
};

const featureDesc: React.CSSProperties = {
  color: styles.brand.slateMuted,
  fontSize: '13px',
  lineHeight: 1.6,
  margin: 0,
};

const features = [
  {
    icon: '\u{1F4CA}',
    title: 'Track Every Donation',
    description: 'Automatically log gifts, generate tax receipts, and monitor donor engagement in real time.',
  },
  {
    icon: '\u{1F3AF}',
    title: 'Launch Campaigns',
    description: 'Set fundraising goals, track progress, and share updates with supporters from one dashboard.',
  },
  {
    icon: '\u{1F4E8}',
    title: 'Engage Your Donors',
    description: 'Send personalized thank-you messages, milestone alerts, and year-end reports effortlessly.',
  },
];

export function WelcomeEmail({
  name,
  loginUrl,
  organizationName = 'DonorLens',
}: WelcomeEmailProps) {
  return (
    <EmailLayout
      preview={`Welcome to ${organizationName} — your account is ready`}
      banner={{ text: '\u2713  Account Created Successfully', style: styles.bannerSuccess }}
      footerText="You're receiving this because you created an account on DonorLens."
      unsubscribeUrl={`${loginUrl.replace(/\/login.*/, '')}/settings/notifications`}
    >
      <Text style={styles.heading}>
        Welcome to {organizationName}
      </Text>

      <Text style={styles.greeting}>Hi {name},</Text>

      <Text style={styles.paragraph}>
        We're thrilled to have you on board. Your account is set up and ready to go.
        {organizationName !== 'DonorLens'
          ? ` Start managing ${organizationName}'s fundraising from a single, powerful dashboard.`
          : ' Start managing your fundraising from a single, powerful dashboard.'}
      </Text>

      <Section style={styles.buttonCenter}>
        <Button href={loginUrl} style={styles.button}>
          Get Started
        </Button>
      </Section>

      <Hr style={styles.hr} />

      <Text style={styles.subheading}>
        Here's what you can do
      </Text>

      {features.map((feature) => (
        <Section key={feature.title} style={featureCard}>
          <Text style={featureIcon}>{feature.icon}</Text>
          <Text style={featureTitle}>{feature.title}</Text>
          <Text style={featureDesc}>{feature.description}</Text>
        </Section>
      ))}

      <Hr style={styles.hr} />

      <Section style={styles.infoBox}>
        <Text style={{ margin: 0, fontSize: '14px', lineHeight: 1.6 }}>
          <strong>Need help getting started?</strong> Our support team is here for you.
          Reply to this email or visit our help center anytime.
        </Text>
      </Section>

      <Text style={styles.paragraphSmall}>
        If you didn't create this account, you can safely ignore this email.
      </Text>
    </EmailLayout>
  );
}
