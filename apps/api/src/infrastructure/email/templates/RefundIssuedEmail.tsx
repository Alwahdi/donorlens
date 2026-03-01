import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

export interface RefundIssuedEmailProps {
  donorName: string;
  amount: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export function RefundIssuedEmail({ donorName, amount, organizationName, unsubscribeUrl }: RefundIssuedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Refund of {amount} from {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Refund Issued</Heading>
          <Text style={styles.paragraph}>Hi {donorName},</Text>
          <Section style={styles.infoBox}>
            A refund of <strong>{amount}</strong> from {organizationName} has been issued. Please
            allow 5–10 business days for the refund to appear on your statement.
          </Section>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>This is an automated notification from DonorLens.</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
