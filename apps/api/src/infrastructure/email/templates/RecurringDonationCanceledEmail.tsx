import * as React from 'react';
import { Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface RecurringDonationCanceledEmailProps {
  donorName: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export function RecurringDonationCanceledEmail({
  donorName,
  organizationName,
  unsubscribeUrl,
}: RecurringDonationCanceledEmailProps) {
  return (
    <EmailLayout
      preview={`Recurring donation to ${organizationName} has been canceled`}
      banner={{ text: 'Recurring Donation', style: styles.bannerNeutral }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.greeting}>Hi {donorName},</Text>
      <Text style={styles.paragraph}>
        This email confirms that your recurring donation to <strong>{organizationName}</strong> has
        been successfully canceled. No further charges will be made to your payment method.
      </Text>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraph}>
        If this was done in error, you can set up a new recurring donation at any time through the
        organization's giving page. Your previous donation history will remain on file.
      </Text>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraph}>
        On behalf of <strong>{organizationName}</strong>, we want to sincerely thank you for your
        past generosity. Every contribution you've made has helped advance our mission and create
        meaningful change. We're grateful for the time you spent as a recurring supporter.
      </Text>

      <Text style={styles.paragraphSmall}>
        We hope to welcome you back in the future. Thank you for making a difference.
      </Text>
    </EmailLayout>
  );
}
