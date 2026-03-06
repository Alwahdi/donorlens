import * as React from 'react';
import { Section, Text, Link, Hr, Button } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface EventReminderEmailProps {
  attendeeName: string;
  eventName: string;
  startDate: string;
  startTime?: string;
  venue: string;
  isVirtual: boolean;
  virtualUrl?: string;
  unsubscribeUrl?: string;
}

export function EventReminderEmail({
  attendeeName,
  eventName,
  startDate,
  startTime,
  venue,
  isVirtual,
  virtualUrl,
  unsubscribeUrl,
}: EventReminderEmailProps) {
  return (
    <EmailLayout
      preview={`Reminder: ${eventName} is tomorrow`}
      banner={{ text: 'Event Tomorrow', style: styles.bannerInfo }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heading}>Your Event Is Tomorrow</Text>
      <Text style={styles.greeting}>Hi {attendeeName},</Text>
      <Text style={styles.paragraph}>
        This is a friendly reminder that <strong>{eventName}</strong> is happening
        tomorrow. Here are the details you'll need:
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
          </tbody>
        </table>
      </Section>

      {isVirtual && virtualUrl && (
        <Section style={styles.infoBox}>
          <Text style={{ margin: '0 0 12px', fontSize: '14px', lineHeight: '1.6', color: styles.brand.infoText }}>
            <strong>Virtual Event Link</strong>
          </Text>
          <Section style={styles.buttonCenter}>
            <Button href={virtualUrl} style={styles.secondaryButton}>
              Join Virtual Event
            </Button>
          </Section>
          <Text style={{ margin: 0, fontSize: '13px', lineHeight: '1.6', color: styles.brand.infoText }}>
            Direct link:{' '}
            <Link href={virtualUrl} style={{ color: styles.brand.accent, textDecoration: 'underline' }}>
              {virtualUrl}
            </Link>
          </Text>
        </Section>
      )}

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraph}>
        {isVirtual
          ? 'Make sure you have a stable internet connection and test your audio/video before the event starts.'
          : 'Plan to arrive a few minutes early to check in and get settled. We recommend checking the venue directions ahead of time.'}
      </Text>

      <Text style={styles.paragraphSmall}>
        See you tomorrow!
      </Text>
    </EmailLayout>
  );
}
