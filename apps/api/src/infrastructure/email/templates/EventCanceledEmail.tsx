import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface EventCanceledEmailProps {
  attendeeName: string;
  eventName: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export function EventCanceledEmail({
  attendeeName,
  eventName,
  organizationName,
  unsubscribeUrl,
}: EventCanceledEmailProps) {
  return (
    <EmailLayout
      preview={`Event canceled: ${eventName}`}
      banner={{ text: 'Event Canceled', style: styles.bannerError }}
      footerText={`${organizationName} — Powered by DonorLens`}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heading}>Event Has Been Canceled</Text>
      <Text style={styles.greeting}>Hi {attendeeName},</Text>
      <Text style={styles.paragraph}>
        We regret to inform you that <strong>{eventName}</strong> has been canceled
        by {organizationName}.
      </Text>

      <Section style={styles.errorBox}>
        <Text style={{ margin: '0 0 4px', fontSize: '14px', fontWeight: 600, color: styles.brand.errorText }}>
          Cancellation Notice
        </Text>
        <Text style={{ margin: 0, fontSize: '14px', lineHeight: '1.6', color: styles.brand.errorText }}>
          This event will no longer take place. Your registration has been
          automatically removed.
        </Text>
      </Section>

      <Section style={styles.infoBox}>
        <Text style={{ margin: 0, fontSize: '14px', lineHeight: '1.6', color: styles.brand.infoText }}>
          <strong>Paid ticket?</strong> If you purchased a ticket, a full refund will
          be processed automatically to your original payment method. Please allow
          5-10 business days for the refund to appear on your statement.
        </Text>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraph}>
        We sincerely apologize for any inconvenience. We encourage you to stay
        connected with {organizationName} for future events and opportunities.
      </Text>

      <Text style={styles.paragraphSmall}>
        If you have any questions about your refund or need further assistance,
        please contact {organizationName} directly.
      </Text>
    </EmailLayout>
  );
}
