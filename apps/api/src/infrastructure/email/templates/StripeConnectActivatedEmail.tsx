import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface StripeConnectActivatedEmailProps {
  organizationName: string;
}

export function StripeConnectActivatedEmail({ organizationName }: StripeConnectActivatedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Payments are now live for {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Payments Are Live!</Heading>
          <Section style={styles.successBox}>
            <strong>{organizationName}</strong> can now accept donations and event ticket payments
            directly through DonorLens.
          </Section>
          <Text style={styles.paragraph}>
            Your Stripe account setup is complete. Donors can now give securely, and you'll receive
            payouts on your configured schedule.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>DonorLens Payments</Text>
        </Container>
      </Body>
    </Html>
  );
}
