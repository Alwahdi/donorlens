import * as React from 'react';
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface SubscriptionPaymentFailedEmailProps {
  organizationName: string;
  plan: string;
  updatePaymentUrl: string;
}

export function SubscriptionPaymentFailedEmail({ organizationName, plan, updatePaymentUrl }: SubscriptionPaymentFailedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Payment failed for your {plan} plan</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Subscription Payment Failed</Heading>
          <Section style={styles.warningBox}>
            We were unable to process the payment for <strong>{organizationName}</strong>'s{' '}
            <strong>{plan}</strong> plan. Please update your payment method to avoid service
            interruption.
          </Section>
          <Button href={updatePaymentUrl} style={styles.button}>Update Payment Method</Button>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>This is an automated notification from DonorLens.</Text>
        </Container>
      </Body>
    </Html>
  );
}
