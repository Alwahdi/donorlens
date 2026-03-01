import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface SubscriptionCreatedEmailProps {
  organizationName: string;
  plan: string;
}

export function SubscriptionCreatedEmail({ organizationName, plan }: SubscriptionCreatedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Your {plan} plan is active</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Plan Activated</Heading>
          <Section style={styles.successBox}>
            <strong>{organizationName}</strong> is now on the <strong>{plan}</strong> plan.
          </Section>
          <Text style={styles.paragraph}>
            You now have access to all features included in your plan. Thank you for choosing
            DonorLens!
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>DonorLens Billing</Text>
        </Container>
      </Body>
    </Html>
  );
}
