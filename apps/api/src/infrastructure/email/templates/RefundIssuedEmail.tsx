import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface RefundIssuedEmailProps {
  donorName: string;
  amount: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export function RefundIssuedEmail({
  donorName,
  amount,
  organizationName,
  unsubscribeUrl,
}: RefundIssuedEmailProps) {
  return (
    <EmailLayout
      preview={`Refund of ${amount} from ${organizationName} has been issued`}
      banner={{ text: 'Refund Issued', style: styles.bannerInfo }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.greeting}>Hi {donorName},</Text>
      <Text style={styles.paragraph}>
        A refund has been initiated for your payment to <strong>{organizationName}</strong>. Here are
        the details:
      </Text>

      <Section style={styles.infoBox}>
        <Text style={{ margin: '0 0 8px', fontWeight: 600, fontSize: '14px' }}>
          Refund confirmation
        </Text>
        <Text style={{ margin: '0 0 4px', fontSize: '14px' }}>
          <strong>Refund Amount:</strong> {amount}
        </Text>
        <Text style={{ margin: '0 0 4px', fontSize: '14px' }}>
          <strong>Organization:</strong> {organizationName}
        </Text>
        <Text style={{ margin: 0, fontSize: '13px', opacity: 0.85 }}>
          Please allow 5-10 business days for the refund to appear on your statement.
        </Text>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraph}>
        The refund will be returned to the original payment method used for the transaction.
        Processing times may vary depending on your bank or card issuer.
      </Text>

      <Text style={styles.paragraphSmall}>
        If you don't see the refund reflected after 10 business days, please contact your financial
        institution. You can also reach out to <strong>{organizationName}</strong> for further
        assistance.
      </Text>
    </EmailLayout>
  );
}
