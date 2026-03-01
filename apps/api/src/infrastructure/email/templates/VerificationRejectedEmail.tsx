import * as React from 'react';
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface VerificationRejectedEmailProps {
  organizationName: string;
  reason: string;
  resubmitUrl: string;
}

export function VerificationRejectedEmail({ organizationName, reason, resubmitUrl }: VerificationRejectedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Verification update for {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Verification Not Approved</Heading>
          <Text style={styles.paragraph}>
            Unfortunately, the verification for <strong>{organizationName}</strong> was not approved.
          </Text>
          <Section style={styles.errorBox}>{reason}</Section>
          <Text style={styles.paragraph}>
            Please review the feedback above, update your information, and resubmit for verification.
          </Text>
          <Button href={resubmitUrl} style={styles.button}>Update & Resubmit</Button>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>
            If you have questions, contact support@donorlens.com.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
