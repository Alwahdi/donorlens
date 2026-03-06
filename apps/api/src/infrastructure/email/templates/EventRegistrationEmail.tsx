import * as React from 'react';
import { Section, Text, Link, Hr, Button } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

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

export function EventRegistrationEmail({
  attendeeName,
  eventName,
  startDate,
  startTime,
  venue,
  isVirtual,
  virtualUrl,
  unsubscribeUrl,
}: EventRegistrationEmailProps) {
  return (
    <EmailLayout
      preview={`You're registered for ${eventName}`}
      banner={{ text: 'Registration Confirmed', style: styles.bannerSuccess }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heading}>You're In!</Text>
      <Text style={styles.greeting}>Hi {attendeeName},</Text>
      <Text style={styles.paragraph}>
        Your registration for <strong>{eventName}</strong> has been confirmed. We've
        reserved your spot and can't wait to see you there.
      </Text>

      <Section style={styles.dataCard}>
        <Text style={styles.label}>Event Details</Text>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={styles.tableLabel}>Event</td>
              <td style={styles.tableValue}>{eventName}</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Date</td>
              <td style={styles.tableValue}>
                {startDate}
                {startTime ? ` at ${startTime}` : ''}
              </td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Location</td>
              <td style={styles.tableValue}>
                {isVirtual ? 'Virtual Event' : venue}
              </td>
            </tr>
            {!isVirtual && venue && (
              <tr>
                <td style={styles.tableLabel}>Venue</td>
                <td style={styles.tableValue}>{venue}</td>
              </tr>
            )}
          </tbody>
        </table>
      </Section>

      {isVirtual && virtualUrl && (
        <Section style={styles.successBox}>
          <Text style={{ ...styles.paragraphSmall, color: styles.brand.successText, margin: '0 0 12px' }}>
            This is a virtual event. Use the link below to join when the event begins.
          </Text>
          <Section style={styles.buttonCenter}>
            <Button href={virtualUrl} style={styles.button}>
              Join Virtual Event
            </Button>
          </Section>
          <Text style={{ ...styles.paragraphSmall, color: styles.brand.successText, margin: 0 }}>
            Or copy this link:{' '}
            <Link href={virtualUrl} style={{ color: styles.brand.primaryDark, textDecoration: 'underline' }}>
              {virtualUrl}
            </Link>
          </Text>
        </Section>
      )}

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraph}>
        Add this event to your calendar so you don't miss it. If your plans change,
        you can cancel your registration at any time.
      </Text>

      <Text style={styles.paragraphSmall}>
        We look forward to seeing you{isVirtual ? ' online' : ' there'}!
      </Text>
    </EmailLayout>
  );
}
