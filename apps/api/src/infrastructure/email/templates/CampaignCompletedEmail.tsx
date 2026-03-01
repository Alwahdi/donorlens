import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface CampaignCompletedEmailProps {
  organizationName: string;
  campaignName: string;
  totalRaised: string;
  donorCount: number;
}

export function CampaignCompletedEmail({ organizationName, campaignName, totalRaised, donorCount }: CampaignCompletedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Campaign completed: {campaignName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Campaign Complete</Heading>
          <Text style={styles.paragraph}>
            <strong>{campaignName}</strong> has been completed. Here's a summary:
          </Text>
          <Section style={styles.receiptBox}>
            <table style={styles.table}>
              <tbody>
                <tr>
                  <td style={styles.tableLabel}>Total Raised</td>
                  <td style={{ ...styles.tableValue, color: '#10b981', fontWeight: 700, fontSize: '18px' }}>{totalRaised}</td>
                </tr>
                <tr>
                  <td style={styles.tableLabel}>Donors</td>
                  <td style={styles.tableValue}>{donorCount}</td>
                </tr>
              </tbody>
            </table>
          </Section>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>{organizationName} — Powered by DonorLens</Text>
        </Container>
      </Body>
    </Html>
  );
}
