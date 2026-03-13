import * as React from 'react';
import { Section, Text, Button, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface SupportTicketReplyEmailProps {
  userName: string;
  ticketTitle: string;
  replyPreview: string;
  replierName: string;
  isAdminReply: boolean;
  organizationName: string;
  ticketUrl: string;
}

export function SupportTicketReplyEmail({
  userName,
  ticketTitle,
  replyPreview,
  replierName,
  isAdminReply,
  organizationName,
  ticketUrl,
}: SupportTicketReplyEmailProps) {
  return (
    <EmailLayout
      preview={`New reply on your support ticket: ${ticketTitle}`}
      banner={{ text: 'Ticket Update', style: styles.bannerInfo }}
    >
      <Text style={styles.heading}>New Reply</Text>

      <Text style={styles.paragraph}>
        Hi <strong>{userName}</strong>, {isAdminReply ? 'our support team' : replierName} has
        replied to your ticket <strong>"{ticketTitle}"</strong>.
      </Text>

      <Section style={styles.dataCard}>
        <Text style={styles.label}>{isAdminReply ? 'Support Team' : replierName}</Text>
        <Text style={{ ...styles.paragraph, margin: '8px 0 0', fontStyle: 'italic' }}>
          "{replyPreview.length > 300 ? replyPreview.slice(0, 300) + '…' : replyPreview}"
        </Text>
      </Section>

      <Section style={styles.buttonCenter}>
        <Button href={ticketUrl} style={styles.button}>
          View Full Reply
        </Button>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        Reply directly from your {organizationName} dashboard to continue the conversation.
      </Text>
    </EmailLayout>
  );
}
