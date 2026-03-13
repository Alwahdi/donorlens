import * as React from 'react';
import { Section, Text, Button, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface SupportTicketCreatedEmailProps {
  userName: string;
  ticketId: string;
  ticketTitle: string;
  ticketCategory: string;
  ticketPriority: string;
  organizationName: string;
  ticketUrl: string;
}

export function SupportTicketCreatedEmail({
  userName,
  ticketId,
  ticketTitle,
  ticketCategory,
  ticketPriority,
  organizationName,
  ticketUrl,
}: SupportTicketCreatedEmailProps) {
  return (
    <EmailLayout
      preview={`Support ticket received: ${ticketTitle}`}
      banner={{ text: 'Support Ticket', style: styles.bannerInfo }}
    >
      <Text style={styles.heading}>Ticket Received</Text>

      <Text style={styles.paragraph}>
        Hi <strong>{userName}</strong>, we've received your support request and our team will be in
        touch soon.
      </Text>

      <Section style={styles.dataCard}>
        <Text style={styles.label}>Ticket #{ticketId.slice(0, 8)}</Text>
        <Text style={{ ...styles.paragraph, fontWeight: 600, marginTop: '4px' }}>
          {ticketTitle}
        </Text>
        <Section style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
          <span style={styles.badgeAccent}>{ticketCategory}</span>
          <span
            style={{
              ...styles.badge,
              backgroundColor: '#f1f5f9',
              color: '#64748b',
              marginLeft: '8px',
            }}
          >
            {ticketPriority}
          </span>
        </Section>
      </Section>

      <Section style={styles.buttonCenter}>
        <Button href={ticketUrl} style={styles.button}>
          View Ticket
        </Button>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        You'll receive email updates when our team responds. You can also check your ticket status
        anytime from the Help & Support page in your {organizationName} dashboard.
      </Text>
    </EmailLayout>
  );
}
