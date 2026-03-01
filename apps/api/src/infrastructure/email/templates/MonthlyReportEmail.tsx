import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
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
    <Html>
      <Head />
      <Preview>Monthly report — {month} {year}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Monthly Report</Heading>
          <Text style={styles.paragraph}>
            <strong>{organizationName}</strong> — {month} {year}
          </Text>
          <Section style={styles.receiptBox}>
            <table style={styles.table}>
              <tbody>
                <tr>
                  <td style={styles.tableLabel}>Donations</td>
                  <td style={styles.tableValue}>{donationCount}</td>
                </tr>
                <tr>
                  <td style={styles.tableLabel}>Total Raised</td>
                  <td style={{ ...styles.tableValue, color: '#10b981', fontWeight: 700 }}>{donationTotal}</td>
                </tr>
                <tr>
                  <td style={styles.tableLabel}>Previous Month</td>
                  <td style={styles.tableValue}>{previousMonthTotal}</td>
                </tr>
                <tr>
                  <td style={styles.tableLabel}>New Donors</td>
                  <td style={styles.tableValue}>{newDonorCount}</td>
                </tr>
              </tbody>
            </table>
          </Section>
          {topDonors.length > 0 && (
            <>
              <Text style={styles.subheading}>Top Donors</Text>
              {topDonors.map((donor, i) => (
                <Text key={i} style={styles.paragraph}>
                  {i + 1}. {donor.name} — {donor.total}
                </Text>
              ))}
            </>
          )}
          <Hr style={styles.hr} />
          <Text style={styles.footer}>{organizationName} — Powered by DonorLens</Text>
        </Container>
      </Body>
    </Html>
  );
}
