import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

export interface DonorMilestoneEmailProps {
  donorName: string;
  organizationName: string;
  milestoneAmount: string;
  lifetimeTotal: string;
  unsubscribeUrl?: string;
}

export function DonorMilestoneEmail({ donorName, organizationName, milestoneAmount, lifetimeTotal, unsubscribeUrl }: DonorMilestoneEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Thank you for {milestoneAmount} in giving!</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Giving Milestone!</Heading>
          <Text style={styles.paragraph}>Dear {donorName},</Text>
          <Section style={styles.successBox}>
            You've reached a <strong>{milestoneAmount}</strong> giving milestone with{' '}
            <strong>{organizationName}</strong>! Your lifetime giving total is{' '}
            <strong>{lifetimeTotal}</strong>.
          </Section>
          <Text style={styles.paragraph}>
            Your continued generosity makes an incredible impact. Thank you for your support!
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>{organizationName} — Powered by DonorLens</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
