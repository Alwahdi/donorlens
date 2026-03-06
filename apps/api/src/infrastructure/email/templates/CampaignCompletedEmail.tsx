import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface CampaignCompletedEmailProps {
  organizationName: string;
  campaignName: string;
  totalRaised: string;
  donorCount: number;
}

export function CampaignCompletedEmail({
  organizationName,
  campaignName,
  totalRaised,
  donorCount,
}: CampaignCompletedEmailProps) {
  return (
    <EmailLayout
      preview={`Campaign complete: ${campaignName} raised ${totalRaised}`}
      banner={{ text: 'Campaign Complete', style: styles.bannerNeutral }}
      footerText={organizationName}
    >
      <Text style={styles.heroLabel}>Total Raised</Text>
      <Text style={styles.heroMetric}>{totalRaised}</Text>

      <Hr style={styles.hr} />

      <Text style={styles.heading}>{campaignName}</Text>
      <Text style={styles.paragraph}>
        This campaign has officially concluded. Here is a summary of the results achieved through
        the generosity of your donor community.
      </Text>

      <Section style={styles.dataCard}>
        <table style={styles.statGrid}>
          <tbody>
            <tr>
              <td style={styles.statCell}>
                <Text style={{ ...styles.statValue, color: styles.brand.primary }}>{totalRaised}</Text>
                <Text style={styles.statLabel}>Total Raised</Text>
              </td>
              <td style={styles.statCell}>
                <Text style={styles.statValue}>{donorCount.toLocaleString()}</Text>
                <Text style={styles.statLabel}>Donors</Text>
              </td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        This is an automated notification from DonorLens on behalf of {organizationName}.
      </Text>
    </EmailLayout>
  );
}
