import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

export interface RecurringDonationCanceledEmailProps {
  donorName: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export function RecurringDonationCanceledEmail({ donorName, organizationName, unsubscribeUrl }: RecurringDonationCanceledEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Recurring donation canceled — {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Recurring Donation Canceled</Heading>
          <Text style={styles.paragraph}>Hi {donorName},</Text>
          <Text style={styles.paragraph}>
            Your recurring donation to <strong>{organizationName}</strong> has been canceled. No
            further charges will be made.
          </Text>
          <Text style={styles.paragraph}>
            If this was a mistake or you'd like to resume giving, you can set up a new recurring
            donation at any time.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>Thank you for your past support.</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
