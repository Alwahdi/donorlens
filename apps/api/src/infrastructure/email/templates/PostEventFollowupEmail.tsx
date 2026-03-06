import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface PostEventFollowupEmailProps {
  attendeeName: string;
  eventName: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export function PostEventFollowupEmail({
  attendeeName,
  eventName,
  organizationName,
  unsubscribeUrl,
}: PostEventFollowupEmailProps) {
  return (
    <EmailLayout
      preview={`Thank you for attending ${eventName}`}
      banner={{ text: 'Thank You', style: styles.bannerSuccess }}
      footerText={`${organizationName} — Powered by DonorLens`}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heading}>Thank You for Attending!</Text>
      <Text style={styles.greeting}>Hi {attendeeName},</Text>
      <Text style={styles.paragraph}>
        Thank you so much for joining us at <strong>{eventName}</strong>. Your
        presence made a real difference, and we hope the experience was meaningful
        to you.
      </Text>

      <Section style={styles.successBox}>
        <Text style={{ margin: 0, fontSize: '14px', lineHeight: '1.6', color: styles.brand.successText }}>
          Events like this are only possible because of supporters like you.
          Whether you attended in person or virtually, your participation helps
          {' '}{organizationName} continue its mission.
        </Text>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.subheading}>Stay Connected</Text>
      <Text style={styles.paragraph}>
        We'd love to keep you in the loop about future events, impact updates, and
        ways to get involved with {organizationName}. Keep an eye on your inbox for
        upcoming opportunities.
      </Text>

      <Text style={styles.paragraphSmall}>
        Thank you again for your support. Together, we're making a lasting impact.
      </Text>
    </EmailLayout>
  );
}
