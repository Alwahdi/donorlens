import * as React from 'react';
import { Section, Text, Button, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface RecurringDonationSetupEmailProps {
  donorName: string;
  amount: string;
  frequency: string;
  organizationName: string;
  setupUrl: string;
  unsubscribeUrl?: string;
}

export function RecurringDonationSetupEmail({
  donorName,
  amount,
  frequency,
  organizationName,
  setupUrl,
  unsubscribeUrl,
}: RecurringDonationSetupEmailProps) {
  return (
    <EmailLayout
      preview={`Set up your recurring ${amount}/${frequency} gift to ${organizationName}`}
      banner={{ text: 'Recurring Gift', style: styles.bannerInfo }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.greeting}>Hi {donorName},</Text>
      <Text style={styles.paragraph}>
        <strong>{organizationName}</strong> has invited you to set up a recurring donation. Your
        ongoing support makes a real difference and helps plan for the future.
      </Text>

      <Section style={styles.infoBox}>
        <Text style={{ margin: '0 0 8px', fontWeight: 600, fontSize: '14px' }}>
          Recurring gift details
        </Text>
        <Text style={{ margin: '0 0 4px', fontSize: '14px' }}>
          <strong>Amount:</strong> {amount}
        </Text>
        <Text style={{ margin: 0, fontSize: '14px' }}>
          <strong>Frequency:</strong> {frequency}
        </Text>
      </Section>

      <Text style={styles.paragraph}>
        Click the button below to review the details and set up your payment method. You can pause,
        update, or cancel your recurring gift at any time through your donor portal.
      </Text>

      <Section style={styles.buttonCenter}>
        <Button href={setupUrl} style={styles.button}>
          Set Up Recurring Gift
        </Button>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        This link expires in 72 hours. If you did not expect this email, you can safely ignore it.
      </Text>
    </EmailLayout>
  );
}
