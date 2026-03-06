import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface CampaignGoalReachedEmailProps {
  organizationName: string;
  campaignName: string;
  goalAmount: string;
  raisedAmount: string;
}

export function CampaignGoalReachedEmail({
  organizationName,
  campaignName,
  goalAmount,
  raisedAmount,
}: CampaignGoalReachedEmailProps) {
  return (
    <EmailLayout
      preview={`Goal reached: ${campaignName} has raised ${raisedAmount}`}
      banner={{ text: 'Goal Reached', style: styles.bannerSuccess }}
      footerText={organizationName}
    >
      <Text style={styles.heroLabel}>Total Raised</Text>
      <Text style={styles.heroMetric}>{raisedAmount}</Text>

      <Hr style={styles.hr} />

      <Section style={styles.successBox}>
        <Text style={{ margin: 0, fontSize: '14px' }}>
          Congratulations! <strong>{campaignName}</strong> has reached its fundraising goal. Your
          team's dedication and your donors' generosity have made this milestone possible.
        </Text>
      </Section>

      <Section style={styles.dataCard}>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={styles.tableLabel}>Campaign</td>
              <td style={styles.tableValue}>{campaignName}</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Goal</td>
              <td style={styles.tableValue}>{goalAmount}</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Raised</td>
              <td style={{ ...styles.tableValue, color: styles.brand.primary, fontWeight: 700 }}>
                {raisedAmount}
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
