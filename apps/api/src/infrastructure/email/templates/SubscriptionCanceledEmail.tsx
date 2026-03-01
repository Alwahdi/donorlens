import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface SubscriptionCanceledEmailProps {
  organizationName: string;
  plan: string;
  activeUntil: string;
}

export function SubscriptionCanceledEmail({ organizationName, plan, activeUntil }: SubscriptionCanceledEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Your {plan} plan has been canceled</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Plan Canceled</Heading>
          <Text style={styles.paragraph}>
            The <strong>{plan}</strong> plan for <strong>{organizationName}</strong> has been
            canceled.
          </Text>
          <Section style={styles.infoBox}>
            Your current plan features will remain active until <strong>{activeUntil}</strong>.
            After that, your account will be downgraded to the free plan.
          </Section>
          <Text style={styles.paragraph}>
            If you change your mind, you can resubscribe at any time from the billing page.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>DonorLens Billing</Text>
        </Container>
      </Body>
    </Html>
  );
}
