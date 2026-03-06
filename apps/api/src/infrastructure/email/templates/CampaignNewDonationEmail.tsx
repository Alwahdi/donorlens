import * as React from 'react';
import { Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface CampaignNewDonationEmailProps {
  organizationName: string;
  campaignName: string;
  donorName: string;
  amount: string;
}

export function CampaignNewDonationEmail({
  organizationName,
  campaignName,
  donorName,
  amount,
}: CampaignNewDonationEmailProps) {
  return (
    <EmailLayout
      preview={`New ${amount} donation to ${campaignName} from ${donorName}`}
      banner={{ text: 'New Donation', style: styles.bannerSuccess }}
      footerText={organizationName}
    >
      <Text style={styles.heroLabel}>Donation Received</Text>
      <Text style={styles.heroMetric}>{amount}</Text>

      <Hr style={styles.hr} />

      <Text style={styles.paragraph}>
        <strong>{donorName}</strong> has made a <strong>{amount}</strong> donation to your
        campaign <strong>{campaignName}</strong>. The funds have been recorded and the donor
        will receive an automated receipt.
      </Text>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        This is an automated notification from DonorLens on behalf of {organizationName}.
      </Text>
    </EmailLayout>
  );
}
