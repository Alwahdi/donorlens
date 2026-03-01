import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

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
    <Html>
      <Head />
      <Preview>{year} Giving Summary — {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>{year} Giving Summary</Heading>
          <Text style={styles.greeting}>Dear {donorName},</Text>
          <Text style={styles.paragraph}>
            Thank you for your generous support of <strong>{organizationName}</strong> in {year}.
            Below is a summary of your contributions.
          </Text>

          <Section style={styles.receiptBox}>
            <table style={styles.table}>
              <tbody>
                <tr>
                  <td style={styles.tableLabel}>Year</td>
                  <td style={styles.tableValue}>{year}</td>
                </tr>
                <tr>
                  <td style={styles.tableLabel}>Total Given</td>
                  <td style={{ ...styles.tableValue, fontWeight: 700, fontSize: '18px', color: '#10b981' }}>
                    {totalGiven}
                  </td>
                </tr>
                <tr>
                  <td style={styles.tableLabel}>Donations</td>
                  <td style={styles.tableValue}>{donations.length}</td>
                </tr>
              </tbody>
            </table>
          </Section>

          <Text style={styles.subheading}>Donation Details</Text>
          <Section style={styles.receiptBox}>
            <table style={{ ...styles.table, fontSize: '13px' }}>
              <thead>
                <tr>
                  <td style={{ ...styles.tableLabel, fontWeight: 600 }}>Date</td>
                  <td style={{ ...styles.tableLabel, fontWeight: 600 }}>Amount</td>
                  <td style={{ ...styles.tableLabel, fontWeight: 600 }}>Receipt #</td>
                </tr>
              </thead>
              <tbody>
                {donations.map((d, i) => (
                  <tr key={i}>
                    <td style={styles.tableValue}>{d.date}</td>
                    <td style={styles.tableValue}>{d.amount}</td>
                    <td style={styles.tableValue}>{d.receiptNumber}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Hr style={styles.hr} />

          <Text style={styles.taxNotice}>
            {taxEin
              ? `${organizationName} is a registered 501(c)(3) nonprofit organization (EIN: ${taxEin}). Contributions are tax-deductible to the extent allowed by law.`
              : `Please retain this summary for your tax records.`}
          </Text>

          <Hr style={styles.hr} />
          <Text style={styles.footer}>{organizationName} — Powered by DonorLens</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
