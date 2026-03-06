import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface EventAttendeeCanceledEmailProps {
  attendeeName: string;
  eventName: string;
  unsubscribeUrl?: string;
}

export function EventAttendeeCanceledEmail({
  attendeeName,
  eventName,
  unsubscribeUrl,
}: EventAttendeeCanceledEmailProps) {
  return (
    <EmailLayout
      preview={`Registration canceled: ${eventName}`}
      banner={{ text: 'Registration Update', style: styles.bannerNeutral }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heading}>Registration Canceled</Text>
      <Text style={styles.greeting}>Hi {attendeeName},</Text>
      <Text style={styles.paragraph}>
        Your registration for <strong>{eventName}</strong> has been successfully
        canceled. If you had a paid ticket, any applicable refund will be processed
        according to the event's refund policy.
      </Text>

      <Section style={styles.infoBox}>
        <Text style={{ margin: 0, fontSize: '14px', lineHeight: '1.6' }}>
          <strong>Changed your mind?</strong> You can re-register for this event at
          any time, subject to availability. Spots may be limited, so we recommend
          registering early if you decide to attend.
        </Text>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        If you did not request this cancellation or believe it was made in error,
        please contact the event organizer directly for assistance.
      </Text>
    </EmailLayout>
  );
}
