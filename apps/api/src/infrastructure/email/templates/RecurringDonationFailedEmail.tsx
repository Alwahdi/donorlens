import * as React from 'react';
import { Section, Text, Button, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface RecurringDonationFailedEmailProps {
  donorName: string;
  amount: string;
  organizationName: string;
  updatePaymentUrl: string;
  unsubscribeUrl?: string;
}

export function RecurringDonationFailedEmail({
  donorName,
  amount,
  organizationName,
  updatePaymentUrl,
  unsubscribeUrl,
}: RecurringDonationFailedEmailProps) {
  return (
    <EmailLayout
      preview={`Action required: Recurring donation of ${amount} to ${organizationName} failed`}
      banner={{ text: 'Action Required', style: styles.bannerWarning }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.greeting}>Hi {donorName},</Text>
      <Text style={styles.paragraph}>
        We attempted to process your scheduled recurring donation, but the payment did not go through.
      </Text>

      <Section style={styles.warningBox}>
        <Text style={{ margin: '0 0 8px', fontWeight: 600, fontSize: '14px' }}>
          Recurring payment unsuccessful
        </Text>
        <Text style={{ margin: '0 0 4px', fontSize: '14px' }}>
          <strong>Amount:</strong> {amount}
        </Text>
        <Text style={{ margin: 0, fontSize: '14px' }}>
          <strong>Organization:</strong> {organizationName}
        </Text>
      </Section>

      <Text style={styles.paragraph}>
        Your payment method may be expired, have insufficient funds, or require verification. We will
        automatically retry the payment, but updating your payment information ensures your recurring
        gift continues without interruption.
      </Text>

      <Section style={styles.buttonCenter}>
        <Button href={updatePaymentUrl} style={styles.button}>
          Update Payment Method
        </Button>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        Your ongoing support means the world to {organizationName}. If you have questions or need
        help, please don't hesitate to reach out.
      </Text>
    </EmailLayout>
  );
}
