import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

export interface PostEventFollowupEmailProps {
  attendeeName: string;
  eventName: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export function PostEventFollowupEmail({ attendeeName, eventName, organizationName, unsubscribeUrl }: PostEventFollowupEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Thanks for attending {eventName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Thank You!</Heading>
          <Text style={styles.paragraph}>Hi {attendeeName},</Text>
          <Text style={styles.paragraph}>
            Thank you for attending <strong>{eventName}</strong>. We hope you had a great experience!
          </Text>
          <Text style={styles.paragraph}>
            Stay connected with {organizationName} for future events and updates.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>{organizationName} — Powered by DonorLens</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
