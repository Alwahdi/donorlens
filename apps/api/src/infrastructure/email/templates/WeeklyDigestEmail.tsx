import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface WeeklyDigestEmailProps {
  organizationName: string;
  donationCount: number;
  donationTotal: string;
  newDonorCount: number;
  upcomingEvents: Array<{ name: string; date: string }>;
  periodStart: string;
  periodEnd: string;
}

export function WeeklyDigestEmail({
  organizationName,
  donationCount,
  donationTotal,
  newDonorCount,
  upcomingEvents,
  periodStart,
  periodEnd,
}: WeeklyDigestEmailProps) {
  return (
    <EmailLayout
      preview={`Weekly digest for ${organizationName} — ${periodStart} to ${periodEnd}`}
      banner={{ text: 'Weekly Digest', style: styles.bannerNeutral }}
      footerText={organizationName}
    >
      <Text style={styles.heading}>Your Week in Review</Text>
      <Text style={styles.paragraph}>
        Here is the fundraising summary for <strong>{organizationName}</strong> from {periodStart}{' '}
        through {periodEnd}.
      </Text>

      <Section style={styles.dataCard}>
        <table style={styles.statGrid}>
          <tbody>
            <tr>
              <td style={styles.statCell}>
                <Text style={styles.statValue}>{donationCount.toLocaleString()}</Text>
                <Text style={styles.statLabel}>Donations</Text>
              </td>
              <td style={styles.statCell}>
                <Text style={{ ...styles.statValue, color: styles.brand.primary }}>{donationTotal}</Text>
                <Text style={styles.statLabel}>Total Raised</Text>
              </td>
              <td style={styles.statCell}>
                <Text style={styles.statValue}>{newDonorCount.toLocaleString()}</Text>
                <Text style={styles.statLabel}>New Donors</Text>
              </td>
            </tr>
          </tbody>
        </table>
      </Section>

      {upcomingEvents.length > 0 && (
        <>
          <Hr style={styles.hrLight} />

          <Text style={styles.subheading}>Upcoming Events</Text>
          {upcomingEvents.map((evt, i) => (
            <Section key={i} style={{ padding: '8px 0', borderBottom: i < upcomingEvents.length - 1 ? `1px solid ${styles.brand.borderLight}` : 'none' }}>
              <Text style={{ ...styles.paragraph, margin: 0, fontWeight: 500, color: styles.brand.navy }}>
                {evt.name}
              </Text>
              <Text style={{ ...styles.paragraphSmall, margin: '2px 0 0' }}>{evt.date}</Text>
            </Section>
          ))}
        </>
      )}

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        This digest is sent automatically each week by DonorLens.
      </Text>
    </EmailLayout>
  );
}
