import * as React from 'react';
import { Section, Text, Button, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface SubscriptionPaymentFailedEmailProps {
  organizationName: string;
  plan: string;
  updatePaymentUrl: string;
}

export function SubscriptionPaymentFailedEmail({
  organizationName,
  plan,
  updatePaymentUrl,
}: SubscriptionPaymentFailedEmailProps) {
  return (
    <EmailLayout
      preview={`Action required: payment failed for your ${plan} plan`}
      banner={{ text: 'Payment Failed', style: styles.bannerError }}
      footerText="DonorLens Billing"
    >
      <Text style={styles.heading}>We couldn't process your payment.</Text>
      <Text style={styles.paragraph}>
        The latest charge for <strong>{organizationName}</strong>'s <strong>{plan}</strong> plan
        was declined. This is typically caused by an expired card, insufficient funds, or a
        temporary hold from your bank.
      </Text>

      <Section style={styles.warningBox}>
        <strong>Service at risk:</strong> If the payment issue is not resolved promptly, your
        subscription features may be suspended. Please update your payment method to maintain
        uninterrupted access.
      </Section>

      <Section style={styles.buttonCenter}>
        <Button href={updatePaymentUrl} style={styles.button}>
          Update Payment Method
        </Button>
      </Section>

      <Hr style={styles.hr} />

      <Text style={styles.subheading}>What happens next?</Text>
      <Text style={styles.paragraph}>
        We will automatically retry the charge over the next few days. To avoid any disruption
        to your fundraising operations, we recommend updating your payment details as soon as
        possible.
      </Text>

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
              <td style={styles.tableLabel}>Status</td>
              <td style={styles.tableValue}>
                <span style={{ color: styles.brand.error, fontWeight: 600 }}>Payment Failed</span>
              </td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        If you believe this is an error or need assistance, please contact our support team.
        We're happy to help resolve any billing issues.
      </Text>
    </EmailLayout>
  );
}
