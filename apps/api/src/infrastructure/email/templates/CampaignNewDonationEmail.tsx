import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface CampaignNewDonationEmailProps {
  organizationName: string;
  campaignName: string;
  donorName: string;
  amount: string;
}

export function CampaignNewDonationEmail({ organizationName, campaignName, donorName, amount }: CampaignNewDonationEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>New {amount} donation to {campaignName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>New Donation</Heading>
          <Text style={styles.paragraph}>
            <strong>{donorName}</strong> donated <strong>{amount}</strong> to{' '}
            <strong>{campaignName}</strong>.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>{organizationName} — Powered by DonorLens</Text>
        </Container>
      </Body>
    </Html>
  );
}
