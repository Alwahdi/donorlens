import * as React from 'react';
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

export interface RecurringDonationFailedEmailProps {
  donorName: string;
  amount: string;
  organizationName: string;
  updatePaymentUrl: string;
  unsubscribeUrl?: string;
}

export function RecurringDonationFailedEmail({ donorName, amount, organizationName, updatePaymentUrl, unsubscribeUrl }: RecurringDonationFailedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Recurring donation payment failed — {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Recurring Payment Failed</Heading>
          <Text style={styles.paragraph}>Hi {donorName},</Text>
          <Section style={styles.warningBox}>
            We were unable to process your recurring donation of <strong>{amount}</strong> to{' '}
            {organizationName}. Your payment method may need to be updated.
          </Section>
          <Text style={styles.paragraph}>
            We'll retry the payment automatically, but you can also update your payment method to
            ensure uninterrupted giving.
          </Text>
          <Button href={updatePaymentUrl} style={styles.button}>Update Payment Method</Button>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>This is an automated notification from DonorLens.</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
