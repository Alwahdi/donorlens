import * as React from 'react';
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Text,
} from '@react-email/components';
import * as styles from './shared-styles.js';

export interface WelcomeEmailProps {
  name: string;
  loginUrl: string;
  organizationName?: string;
}

export function WelcomeEmail({
  name,
  loginUrl,
  organizationName = 'DonorLens',
}: WelcomeEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Welcome to {organizationName} — get started today</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Welcome to {organizationName}</Heading>
          <Text style={styles.paragraph}>Hi {name},</Text>
          <Text style={styles.paragraph}>
            Your account is ready. Sign in to start managing donations, campaigns, and donor
            relationships.
          </Text>
          <Button href={loginUrl} style={styles.button}>
            Get Started
          </Button>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>
            If you didn't create this account, you can safely ignore this email.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
