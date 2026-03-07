import * as React from 'react';
import { Section, Text, Link, Hr, Button } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface EventInvitationEmailProps {
  inviteeName: string;
  eventName: string;
  organizationName: string;
  startDate: string;
  startTime?: string;
  venue: string;
  isVirtual: boolean;
  virtualUrl?: string;
  customMessage?: string;
  rsvpUrl: string;
  unsubscribeUrl?: string;
}

export function EventInvitationEmail({
  inviteeName,
  eventName,
  organizationName,
  startDate,
  startTime,
  venue,
  isVirtual,
  virtualUrl,
  customMessage,
  rsvpUrl,
  unsubscribeUrl,
}: EventInvitationEmailProps) {
  return (
    <EmailLayout
      preview={`You're invited to ${eventName}`}
      banner={{ text: "You're Invited!", style: styles.bannerInfo }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heading}>You're Invited!</Text>
      <Text style={styles.greeting}>Hi {inviteeName},</Text>
      <Text style={styles.paragraph}>
        <strong>{organizationName}</strong> would like to invite you to{' '}
        <strong>{eventName}</strong>. We'd love to have you join us!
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

      {customMessage && (
        <Section style={styles.infoBox}>
          <Text style={{ ...styles.paragraphSmall, color: styles.brand.infoText, margin: 0 }}>
            {customMessage}
          </Text>
        </Section>
      )}

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraph}>Please let us know if you can make it:</Text>

      <Section style={styles.buttonCenter}>
        <table cellPadding="0" cellSpacing="0" style={{ margin: '0 auto' }}>
          <tbody>
            <tr>
              <td style={{ padding: '0 6px' }}>
                <Button
                  href={`${rsvpUrl}?response=accepted`}
                  style={{
                    ...styles.button,
                    backgroundColor: styles.brand.success,
                    padding: '12px 24px',
                  }}
                >
                  Accept
                </Button>
              </td>
              <td style={{ padding: '0 6px' }}>
                <Button
                  href={`${rsvpUrl}?response=maybe`}
                  style={{
                    ...styles.button,
                    backgroundColor: styles.brand.warning,
                    padding: '12px 24px',
                  }}
                >
                  Maybe
                </Button>
              </td>
              <td style={{ padding: '0 6px' }}>
                <Button
                  href={`${rsvpUrl}?response=declined`}
                  style={{
                    ...styles.button,
                    backgroundColor: 'transparent',
                    color: styles.brand.slate,
                    border: `1px solid ${styles.brand.border}`,
                    padding: '12px 24px',
                  }}
                >
                  Decline
                </Button>
              </td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Text style={styles.paragraphSmall}>
        Or respond directly by visiting:{' '}
        <Link href={rsvpUrl} style={{ color: styles.brand.primaryDark, textDecoration: 'underline' }}>
          {rsvpUrl}
        </Link>
      </Text>

      <Text style={styles.paragraphSmall}>
        We hope to see you{isVirtual ? ' online' : ' there'}!
      </Text>
    </EmailLayout>
  );
}
