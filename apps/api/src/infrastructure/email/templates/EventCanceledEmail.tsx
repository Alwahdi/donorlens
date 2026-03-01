import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

export interface EventCanceledEmailProps {
  attendeeName: string;
  eventName: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export function EventCanceledEmail({ attendeeName, eventName, organizationName, unsubscribeUrl }: EventCanceledEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Event canceled: {eventName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Event Canceled</Heading>
          <Text style={styles.paragraph}>Hi {attendeeName},</Text>
          <Section style={styles.errorBox}>
            <strong>{eventName}</strong> has been canceled by {organizationName}. If you had a paid
            ticket, a refund will be processed automatically.
          </Section>
          <Text style={styles.paragraph}>
            We apologize for any inconvenience.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>{organizationName} — Powered by DonorLens</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
