import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface MonthlyReportEmailProps {
  organizationName: string;
  donationCount: number;
  donationTotal: string;
  newDonorCount: number;
  topDonors: Array<{ name: string; total: string }>;
  month: string;
  year: string;
  previousMonthTotal: string;
}

export function MonthlyReportEmail({
  organizationName,
  donationCount,
  donationTotal,
  newDonorCount,
  topDonors,
  month,
  year,
  previousMonthTotal,
}: MonthlyReportEmailProps) {
  return (
    <EmailLayout
      preview={`${month} ${year} fundraising report for ${organizationName}`}
      banner={{ text: 'Monthly Report', style: styles.bannerNeutral }}
      footerText={organizationName}
    >
      <Text style={styles.heroLabel}>{month} {year}</Text>
      <Text style={styles.heroMetric}>{donationTotal}</Text>
      <Text style={styles.heroLabel}>Total Raised</Text>

      <Hr style={styles.hr} />

      <Text style={styles.paragraph}>
        Here is the monthly fundraising summary for <strong>{organizationName}</strong>.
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
                <Text style={styles.statValue}>{newDonorCount.toLocaleString()}</Text>
                <Text style={styles.statLabel}>New Donors</Text>
              </td>
              <td style={styles.statCell}>
                <Text style={styles.statValue}>{previousMonthTotal}</Text>
                <Text style={styles.statLabel}>Previous Month</Text>
              </td>
            </tr>
          </tbody>
        </table>
      </Section>

      {topDonors.length > 0 && (
        <>
          <Hr style={styles.hrLight} />

          <Text style={styles.subheading}>Top Donors</Text>
          {topDonors.map((donor, i) => (
            <Section key={i} style={{ padding: '8px 0', borderBottom: i < topDonors.length - 1 ? `1px solid ${styles.brand.borderLight}` : 'none' }}>
              <Text style={{ ...styles.paragraph, margin: 0 }}>
                <span style={{ color: styles.brand.slateMuted, fontWeight: 600, marginRight: '8px' }}>
                  {i + 1}.
                </span>{' '}
                <strong>{donor.name}</strong>
                <span style={{ float: 'right' as const, color: styles.brand.primary, fontWeight: 600 }}>
                  {donor.total}
                </span>
              </Text>
            </Section>
          ))}
        </>
      )}

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        This report is generated automatically each month by DonorLens.
      </Text>
    </EmailLayout>
  );
}
