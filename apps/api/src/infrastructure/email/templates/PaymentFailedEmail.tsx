import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface PaymentFailedEmailProps {
  donorName: string;
  amount: string;
  organizationName: string;
  failureReason?: string;
  unsubscribeUrl?: string;
}

export function PaymentFailedEmail({
  donorName,
  amount,
  organizationName,
  failureReason,
  unsubscribeUrl,
}: PaymentFailedEmailProps) {
  return (
    <EmailLayout
      preview={`Payment of ${amount} to ${organizationName} failed`}
      banner={{ text: 'Payment Failed', style: styles.bannerError }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.greeting}>Hi {donorName},</Text>
      <Text style={styles.paragraph}>
        We were unable to process your payment of <strong>{amount}</strong> to{' '}
        <strong>{organizationName}</strong>.
      </Text>

      <Section style={styles.errorBox}>
        <Text style={{ margin: '0 0 8px', fontWeight: 600, fontSize: '14px' }}>
          Payment could not be completed
        </Text>
        {failureReason && (
          <Text style={{ margin: '0 0 8px', fontSize: '14px' }}>
            <strong>Reason:</strong> {failureReason}
          </Text>
        )}
        <Text style={{ margin: 0, fontSize: '13px', opacity: 0.85 }}>
          Amount: {amount}
        </Text>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.subheading}>What you can do</Text>
      <Text style={styles.paragraph}>
        Please verify your payment method is up to date and has sufficient funds, then try your
        donation again. Common causes include expired cards, insufficient funds, or temporary holds
        from your bank.
      </Text>
      <Text style={styles.paragraph}>
        If the issue persists, contact your bank or card issuer for more details. You can also reach
        out to <strong>{organizationName}</strong> for assistance with alternative payment options.
      </Text>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        No charges have been made to your account for this transaction.
      </Text>
    </EmailLayout>
  );
}
