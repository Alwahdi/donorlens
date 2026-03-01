import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface PasswordChangedEmailProps {
  name: string;
}

export function PasswordChangedEmail({ name }: PasswordChangedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Your password has been changed</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Password Changed</Heading>
          <Text style={styles.paragraph}>Hi {name},</Text>
          <Section style={styles.warningBox}>
            Your password was successfully changed and all other sessions have been revoked. If you
            did not make this change, please reset your password immediately and contact support.
          </Section>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>
            This is an automated security notification from DonorLens.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
