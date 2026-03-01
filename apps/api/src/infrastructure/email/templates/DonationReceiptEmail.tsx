import * as React from 'react';
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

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
  const previewText = `Donation receipt from ${organizationName} — ${amount}`;

  return (
    <Html>
      <Head />
      <Preview>{previewText}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Donation Receipt</Heading>
          <Text style={styles.greeting}>Dear {donorName},</Text>
          <Text style={styles.paragraph}>
            Thank you for your {isRecurring ? `${recurringFrequency} recurring ` : ''}donation to{' '}
            <strong>{organizationName}</strong>. Your generosity makes our mission possible.
          </Text>

          <Section style={styles.receiptBox}>
            <table style={styles.table}>
              <tbody>
                <tr>
                  <td style={styles.tableLabel}>Receipt Number</td>
                  <td style={styles.tableValue}>{receiptNumber}</td>
                </tr>
                <tr>
                  <td style={styles.tableLabel}>Amount</td>
                  <td style={{ ...styles.tableValue, fontWeight: 700, fontSize: '18px', color: '#10b981' }}>
                    {amount}
                  </td>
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

          <Hr style={styles.hr} />

          <Text style={styles.taxNotice}>
            {taxEin
              ? `${organizationName} is a registered 501(c)(3) nonprofit organization (EIN: ${taxEin}). This donation is tax-deductible to the extent allowed by law. No goods or services were provided in exchange for this contribution.`
              : `Please retain this receipt for your tax records. No goods or services were provided in exchange for this contribution.`}
          </Text>

          <Hr style={styles.hr} />

          <Text style={styles.footer}>
            Questions? Contact{' '}
            <Link
              href={`mailto:support@${organizationName.toLowerCase().replace(/\s+/g, '')}.org`}
              style={styles.link}
            >
              {organizationName}
            </Link>
          </Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
