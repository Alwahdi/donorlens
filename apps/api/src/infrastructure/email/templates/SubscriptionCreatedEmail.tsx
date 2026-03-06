import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface SubscriptionCreatedEmailProps {
  organizationName: string;
  plan: string;
}

export function SubscriptionCreatedEmail({ organizationName, plan }: SubscriptionCreatedEmailProps) {
  return (
    <EmailLayout
      preview={`Your ${plan} plan is now active — welcome aboard`}
      banner={{ text: 'Plan Activated', style: styles.bannerSuccess }}
      footerText="DonorLens Billing"
    >
      <Text style={styles.heading}>You're all set.</Text>
      <Text style={styles.paragraph}>
        <strong>{organizationName}</strong> has been upgraded and your new plan is active immediately.
      </Text>

      <Section style={styles.successBox}>
        Your subscription is confirmed. All plan features are now unlocked and ready to use.
      </Section>

      <Section style={{ textAlign: 'center' as const, margin: '24px 0' }}>
        <span style={styles.badgeAccent}>{plan}</span>
      </Section>

      <Hr style={styles.hr} />

      <Text style={styles.subheading}>What's included</Text>
      <Text style={styles.paragraph}>
        Your <strong>{plan}</strong> plan gives you access to advanced fundraising tools,
        priority support, expanded reporting, and everything you need to grow your mission.
        All features are available right now — no additional setup required.
      </Text>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        You can manage your subscription, view invoices, or change your plan at any time from
        the Billing page in your dashboard. If you have any questions, our support team is here
        to help.
      </Text>
    </EmailLayout>
  );
}
