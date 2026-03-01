import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface CampaignGoalReachedEmailProps {
  organizationName: string;
  campaignName: string;
  goalAmount: string;
  raisedAmount: string;
}

export function CampaignGoalReachedEmail({ organizationName, campaignName, goalAmount, raisedAmount }: CampaignGoalReachedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Goal reached: {campaignName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Goal Reached!</Heading>
          <Section style={styles.successBox}>
            <strong>{campaignName}</strong> has reached its fundraising goal!
          </Section>
          <Section style={styles.receiptBox}>
            <table style={styles.table}>
              <tbody>
                <tr>
                  <td style={styles.tableLabel}>Goal</td>
                  <td style={styles.tableValue}>{goalAmount}</td>
                </tr>
                <tr>
                  <td style={styles.tableLabel}>Raised</td>
                  <td style={{ ...styles.tableValue, color: '#10b981', fontWeight: 700 }}>{raisedAmount}</td>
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
