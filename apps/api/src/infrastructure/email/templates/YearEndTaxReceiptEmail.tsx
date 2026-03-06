import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface YearEndTaxReceiptEmailProps {
  donorName: string;
  organizationName: string;
  year: string;
  totalGiven: string;
  donations: Array<{ date: string; amount: string; receiptNumber: string }>;
  taxEin?: string;
  unsubscribeUrl?: string;
}

export function YearEndTaxReceiptEmail({
  donorName,
  organizationName,
  year,
  totalGiven,
  donations,
  taxEin,
  unsubscribeUrl,
}: YearEndTaxReceiptEmailProps) {
  return (
    <EmailLayout
      preview={`${year} Giving Summary — ${totalGiven} to ${organizationName}`}
      banner={{ text: 'Tax Receipt', style: styles.bannerNeutral }}
      footerText={organizationName}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heroLabel}>{year} Total Giving</Text>
      <Text style={styles.heroMetric}>{totalGiven}</Text>

      <Hr style={styles.hr} />

      <Text style={styles.greeting}>Dear {donorName},</Text>
      <Text style={styles.paragraph}>
        Thank you for your generous support of <strong>{organizationName}</strong> in {year}.
        Below is a complete summary of your contributions for your tax records.
      </Text>

      <Text style={styles.subheading}>Donation Details</Text>
      <Section style={styles.dataCard}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.tableHeaderCell}>Date</th>
              <th style={styles.tableHeaderCell}>Amount</th>
              <th style={styles.tableHeaderCell}>Receipt #</th>
            </tr>
          </thead>
          <tbody>
            {donations.map((d, i) => (
              <tr key={i}>
                <td style={styles.tableValue}>{d.date}</td>
                <td style={{ ...styles.tableValue, fontWeight: 600 }}>{d.amount}</td>
                <td style={{ ...styles.tableValue, fontFamily: 'monospace', fontSize: '13px' }}>
                  {d.receiptNumber}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.taxNotice}>
        {taxEin
          ? `${organizationName} is a registered 501(c)(3) nonprofit organization (EIN: ${taxEin}). Contributions are tax-deductible to the extent allowed by law. No goods or services were provided in exchange for these contributions. Please retain this summary for your tax records.`
          : 'No goods or services were provided in exchange for these contributions. Please retain this summary for your tax records.'}
      </Text>

      <Text style={styles.paragraphSmall}>
        If you have questions about your giving history, please contact {organizationName} directly.
      </Text>
    </EmailLayout>
  );
}
