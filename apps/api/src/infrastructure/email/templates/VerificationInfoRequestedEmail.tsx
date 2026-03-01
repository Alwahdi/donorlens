import * as React from 'react';
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface VerificationInfoRequestedEmailProps {
  organizationName: string;
  notes: string;
  onboardingUrl: string;
}

export function VerificationInfoRequestedEmail({ organizationName, notes, onboardingUrl }: VerificationInfoRequestedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Additional information needed for {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Additional Information Needed</Heading>
          <Text style={styles.paragraph}>
            Our review team needs additional information to complete verification of{' '}
            <strong>{organizationName}</strong>.
          </Text>
          <Section style={styles.infoBox}>{notes}</Section>
          <Text style={styles.paragraph}>
            Please update your onboarding details and resubmit when ready.
          </Text>
          <Button href={onboardingUrl} style={styles.button}>Update Information</Button>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>
            If you have questions, contact support@donorlens.com.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
