import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface SubscriptionCanceledEmailProps {
  organizationName: string;
  plan: string;
  activeUntil: string;
}

export function SubscriptionCanceledEmail({
  organizationName,
  plan,
  activeUntil,
}: SubscriptionCanceledEmailProps) {
  return (
    <EmailLayout
      preview={`Your ${plan} plan has been canceled — active until ${activeUntil}`}
      banner={{ text: 'Subscription Update', style: styles.bannerNeutral }}
      footerText="DonorLens Billing"
    >
      <Text style={styles.heading}>Your plan has been canceled.</Text>
      <Text style={styles.paragraph}>
        We've processed the cancellation of the <strong>{plan}</strong> plan for{' '}
        <strong>{organizationName}</strong>. We're sorry to see you go.
      </Text>

      <Section style={styles.infoBox}>
        <strong>No immediate changes:</strong> Your current plan and all its features will remain
        fully active until <strong>{activeUntil}</strong>. After that date, your account will
        automatically transition to the free tier.
      </Section>

      <Section style={styles.dataCard}>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={styles.tableLabel}>Organization</td>
              <td style={styles.tableValue}>{organizationName}</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Plan</td>
              <td style={styles.tableValue}>{plan}</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Active Until</td>
              <td style={styles.tableValue}>
                <strong>{activeUntil}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Hr style={styles.hr} />

      <Text style={styles.subheading}>Changed your mind?</Text>
      <Text style={styles.paragraph}>
        You can resubscribe at any time from the Billing page in your dashboard. If you
        reactivate before <strong>{activeUntil}</strong>, there will be no gap in service and
        your data will remain exactly as you left it.
      </Text>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        Your donor records, campaign history, and reports will be preserved on the free tier.
        If you have questions about what's included or need help with the transition, our
        support team is available to assist.
      </Text>
    </EmailLayout>
  );
}
