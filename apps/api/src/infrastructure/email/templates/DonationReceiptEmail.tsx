import * as React from 'react';
import { Section, Text, Hr, Link } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface DonationReceiptEmailProps {
  donorName: string;
  amount: string;
  date: string;
  receiptNumber: string;
  organizationName: string;
  isRecurring?: boolean;
  recurringFrequency?: string;
  taxEin?: string;
  unsubscribeUrl?: string;
}

export function DonationReceiptEmail({
  donorName,
  amount,
  date,
  receiptNumber,
  organizationName,
  isRecurring = false,
  recurringFrequency,
  taxEin,
  unsubscribeUrl,
}: DonationReceiptEmailProps) {
  return (
    <EmailLayout
      preview={`Donation receipt from ${organizationName} — ${amount}`}
      banner={{ text: 'Donation Receipt', style: styles.bannerSuccess }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heroLabel}>Amount Donated</Text>
      <Text style={styles.heroMetric}>{amount}</Text>

      {isRecurring && (
        <Section style={{ textAlign: 'center' as const, margin: '8px 0 0' }}>
          <span style={styles.badge}>
            {recurringFrequency
              ? `${recurringFrequency.charAt(0).toUpperCase()}${recurringFrequency.slice(1)} Recurring`
              : 'Recurring'}
          </span>
        </Section>
      )}

      <Hr style={styles.hr} />

      <Text style={styles.greeting}>Dear {donorName},</Text>
      <Text style={styles.paragraph}>
        Thank you for your generous{' '}
        {isRecurring && recurringFrequency ? `${recurringFrequency} recurring ` : ''}
        donation to <strong>{organizationName}</strong>. Your support directly fuels our mission and
        creates lasting impact in the communities we serve.
      </Text>

      <Section style={styles.dataCard}>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={styles.tableLabel}>Receipt Number</td>
              <td style={styles.tableValue}>{receiptNumber}</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Date</td>
              <td style={styles.tableValue}>{date}</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Organization</td>
              <td style={styles.tableValue}>{organizationName}</td>
            </tr>
            {isRecurring && recurringFrequency && (
              <tr>
                <td style={styles.tableLabel}>Frequency</td>
                <td style={styles.tableValue}>
                  {recurringFrequency.charAt(0).toUpperCase() + recurringFrequency.slice(1)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.taxNotice}>
        {taxEin
          ? `${organizationName} is a registered 501(c)(3) nonprofit organization (EIN: ${taxEin}). This donation may be tax-deductible to the extent allowed by law. No goods or services were provided in exchange for this contribution. Please retain this receipt for your records.`
          : 'Please retain this receipt for your tax records. No goods or services were provided in exchange for this contribution.'}
      </Text>

      <Text style={styles.paragraphSmall}>
        Questions about your donation? Contact{' '}
        <Link href={`mailto:support@donorlens.com`} style={styles.link}>
          {organizationName}
        </Link>{' '}
        directly for assistance.
      </Text>
    </EmailLayout>
  );
}
