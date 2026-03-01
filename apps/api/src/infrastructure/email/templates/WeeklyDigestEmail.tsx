import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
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
    <Html>
      <Head />
      <Preview>Weekly digest — {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Weekly Digest</Heading>
          <Text style={styles.paragraph}>
            Here's your weekly summary for <strong>{organizationName}</strong> ({periodStart} –{' '}
            {periodEnd}).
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
                  <td style={styles.tableLabel}>New Donors</td>
                  <td style={styles.tableValue}>{newDonorCount}</td>
                </tr>
              </tbody>
            </table>
          </Section>
          {upcomingEvents.length > 0 && (
            <>
              <Text style={styles.subheading}>Upcoming Events</Text>
              {upcomingEvents.map((evt, i) => (
                <Text key={i} style={styles.paragraph}>
                  • <strong>{evt.name}</strong> — {evt.date}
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
