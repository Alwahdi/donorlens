import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

export interface EventUpdatedEmailProps {
  attendeeName: string;
  eventName: string;
  changes: string;
  startDate: string;
  venue: string;
  unsubscribeUrl?: string;
}

export function EventUpdatedEmail({ attendeeName, eventName, changes, startDate, venue, unsubscribeUrl }: EventUpdatedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Event updated: {eventName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Event Updated</Heading>
          <Text style={styles.paragraph}>Hi {attendeeName},</Text>
          <Section style={styles.infoBox}>
            <strong>{eventName}</strong> has been updated. The following has changed: {changes}.
          </Section>
          <Section style={styles.receiptBox}>
            <table style={styles.table}>
              <tbody>
                <tr>
                  <td style={styles.tableLabel}>Date</td>
                  <td style={styles.tableValue}>{startDate}</td>
                </tr>
                <tr>
                  <td style={styles.tableLabel}>Location</td>
                  <td style={styles.tableValue}>{venue}</td>
                </tr>
              </tbody>
            </table>
          </Section>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>This is an automated notification from DonorLens.</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
