import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

export interface PaymentFailedEmailProps {
  donorName: string;
  amount: string;
  organizationName: string;
  failureReason?: string;
  unsubscribeUrl?: string;
}

export function PaymentFailedEmail({ donorName, amount, organizationName, failureReason, unsubscribeUrl }: PaymentFailedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Payment of {amount} to {organizationName} failed</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Payment Failed</Heading>
          <Text style={styles.paragraph}>Hi {donorName},</Text>
          <Section style={styles.errorBox}>
            Your payment of <strong>{amount}</strong> to {organizationName} could not be processed.
            {failureReason ? ` Reason: ${failureReason}` : ''}
          </Section>
          <Text style={styles.paragraph}>
            Please verify your payment method and try again. If the issue persists, contact your
            bank or reach out to {organizationName} for assistance.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>This is an automated notification from DonorLens.</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
