import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface EventUpdatedEmailProps {
  attendeeName: string;
  eventName: string;
  changes: string;
  startDate: string;
  venue: string;
  unsubscribeUrl?: string;
}

export function EventUpdatedEmail({
  attendeeName,
  eventName,
  changes,
  startDate,
  venue,
  unsubscribeUrl,
}: EventUpdatedEmailProps) {
  return (
    <EmailLayout
      preview={`Event updated: ${eventName}`}
      banner={{ text: 'Event Updated', style: styles.bannerWarning }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heading}>Event Details Have Changed</Text>
      <Text style={styles.greeting}>Hi {attendeeName},</Text>
      <Text style={styles.paragraph}>
        We're writing to let you know that <strong>{eventName}</strong> has been
        updated by the organizer. Please review the changes below.
      </Text>

      <Section style={styles.warningBox}>
        <Text style={{ margin: '0 0 4px', fontSize: '14px', fontWeight: 600, color: styles.brand.warningText }}>
          What Changed
        </Text>
        <Text style={{ margin: 0, fontSize: '14px', lineHeight: '1.6', color: styles.brand.warningText }}>
          {changes}
        </Text>
      </Section>

      <Section style={styles.dataCard}>
        <Text style={styles.label}>Updated Event Details</Text>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={styles.tableLabel}>Event</td>
              <td style={styles.tableValue}>{eventName}</td>
            </tr>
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

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraph}>
        Your registration remains active. No action is required unless the updated
        details no longer work for your schedule.
      </Text>

      <Text style={styles.paragraphSmall}>
        If you have questions about these changes, please reach out to the event
        organizer directly.
      </Text>
    </EmailLayout>
  );
}
