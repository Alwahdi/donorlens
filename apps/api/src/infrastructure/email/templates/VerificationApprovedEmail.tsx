import * as React from 'react';
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface VerificationApprovedEmailProps {
  organizationName: string;
  dashboardUrl: string;
}

export function VerificationApprovedEmail({ organizationName, dashboardUrl }: VerificationApprovedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{organizationName} has been verified</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>You're Verified!</Heading>
          <Section style={styles.successBox}>
            <strong>{organizationName}</strong> has been verified. You can now accept donations and
            access all platform features.
          </Section>
          <Text style={styles.paragraph}>
            Your organization is fully set up and ready to collect payments. Head to your dashboard
            to get started.
          </Text>
          <Button href={dashboardUrl} style={styles.button}>Go to Dashboard</Button>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>Thank you for choosing DonorLens.</Text>
        </Container>
      </Body>
    </Html>
  );
}
