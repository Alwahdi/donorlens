import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

export interface EventAttendeeCanceledEmailProps {
  attendeeName: string;
  eventName: string;
  unsubscribeUrl?: string;
}

export function EventAttendeeCanceledEmail({ attendeeName, eventName, unsubscribeUrl }: EventAttendeeCanceledEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Registration canceled: {eventName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Registration Canceled</Heading>
          <Text style={styles.paragraph}>Hi {attendeeName},</Text>
          <Text style={styles.paragraph}>
            Your registration for <strong>{eventName}</strong> has been canceled.
          </Text>
          <Text style={styles.paragraph}>
            If this was a mistake, you can register again at any time while space is available.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>This is an automated notification from DonorLens.</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
