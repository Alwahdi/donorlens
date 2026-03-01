import * as React from 'react';
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface VerificationSubmittedAdminEmailProps {
  organizationName: string;
  organizationId: string;
  reviewUrl: string;
}

export function VerificationSubmittedAdminEmail({ organizationName, organizationId, reviewUrl }: VerificationSubmittedAdminEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>New verification request: {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>New Verification Request</Heading>
          <Text style={styles.paragraph}>
            <strong>{organizationName}</strong> has submitted their verification for review.
          </Text>
          <Text style={styles.paragraph}>
            Organization ID: <code>{organizationId}</code>
          </Text>
          <Button href={reviewUrl} style={styles.secondaryButton}>Review Now</Button>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>DonorLens Admin Notification</Text>
        </Container>
      </Body>
    </Html>
  );
}
