import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface DonorMilestoneEmailProps {
  donorName: string;
  organizationName: string;
  milestoneAmount: string;
  lifetimeTotal: string;
  unsubscribeUrl?: string;
}

export function DonorMilestoneEmail({
  donorName,
  organizationName,
  milestoneAmount,
  lifetimeTotal,
  unsubscribeUrl,
}: DonorMilestoneEmailProps) {
  return (
    <EmailLayout
      preview={`You've reached a ${milestoneAmount} giving milestone with ${organizationName}!`}
      banner={{ text: 'Giving Milestone', style: styles.bannerSuccess }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heroLabel}>Milestone Reached</Text>
      <Text style={styles.heroMetric}>{milestoneAmount}</Text>

      <Hr style={styles.hr} />

      <Text style={styles.greeting}>Dear {donorName},</Text>

      <Section style={styles.successBox}>
        <Text style={{ margin: 0, fontSize: '14px' }}>
          Congratulations! Your cumulative giving to <strong>{organizationName}</strong> has reached{' '}
          <strong>{milestoneAmount}</strong>. This is a remarkable testament to your dedication and
          generosity.
        </Text>
      </Section>

      <Section style={styles.dataCard}>
        <table style={styles.statGrid}>
          <tbody>
            <tr>
              <td style={styles.statCell}>
                <Text style={styles.statValue}>{lifetimeTotal}</Text>
                <Text style={styles.statLabel}>Lifetime Total</Text>
              </td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Text style={styles.paragraph}>
        Every dollar you've contributed has helped <strong>{organizationName}</strong> advance its
        mission and serve the community. Your sustained commitment sets you apart as one of our most
        valued supporters.
      </Text>

      <Text style={styles.paragraph}>
        Thank you for making this journey with us. We look forward to the continued impact we can
        create together.
      </Text>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        With gratitude, the {organizationName} team
      </Text>
    </EmailLayout>
  );
}
