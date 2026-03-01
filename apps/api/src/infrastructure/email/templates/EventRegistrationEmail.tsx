import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';
import { UnsubscribeFooter } from './UnsubscribeFooter.js';

export interface EventRegistrationEmailProps {
  attendeeName: string;
  eventName: string;
  startDate: string;
  startTime?: string;
  venue: string;
  isVirtual: boolean;
  virtualUrl?: string;
  unsubscribeUrl?: string;
}

export function EventRegistrationEmail({ attendeeName, eventName, startDate, startTime, venue, isVirtual, virtualUrl, unsubscribeUrl }: EventRegistrationEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>You're registered: {eventName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>You're In!</Heading>
          <Text style={styles.paragraph}>Hi {attendeeName},</Text>
          <Text style={styles.paragraph}>
            Your registration for <strong>{eventName}</strong> is confirmed.
          </Text>
          <Section style={styles.receiptBox}>
            <table style={styles.table}>
              <tbody>
                <tr>
                  <td style={styles.tableLabel}>Date</td>
                  <td style={styles.tableValue}>{startDate}{startTime ? ` at ${startTime}` : ''}</td>
                </tr>
                <tr>
                  <td style={styles.tableLabel}>Location</td>
                  <td style={styles.tableValue}>{venue}</td>
                </tr>
                {isVirtual && virtualUrl && (
                  <tr>
                    <td style={styles.tableLabel}>Link</td>
                    <td style={styles.tableValue}>
                      <Link href={virtualUrl} style={styles.link}>{virtualUrl}</Link>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Section>
          <Text style={styles.paragraph}>See you there!</Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>This is a registration confirmation from DonorLens.</Text>
          <UnsubscribeFooter unsubscribeUrl={unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  );
}
