import * as React from 'react';
import { Section, Text, Button, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface SupportTicketStatusEmailProps {
  userName: string;
  ticketTitle: string;
  oldStatus: string;
  newStatus: string;
  organizationName: string;
  ticketUrl: string;
}

const statusLabels: Record<string, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  pending: 'Pending',
  resolved: 'Resolved',
  closed: 'Closed',
};

function getBannerStyle(status: string) {
  if (status === 'resolved') return styles.bannerSuccess;
  if (status === 'closed') return styles.bannerNeutral;
  return styles.bannerInfo;
}

export function SupportTicketStatusEmail({
  userName,
  ticketTitle,
  oldStatus,
  newStatus,
  organizationName,
  ticketUrl,
}: SupportTicketStatusEmailProps) {
  const isResolved = newStatus === 'resolved' || newStatus === 'closed';

  return (
    <EmailLayout
      preview={`Ticket "${ticketTitle}" is now ${statusLabels[newStatus] ?? newStatus}`}
      banner={{ text: 'Ticket Status Update', style: getBannerStyle(newStatus) }}
    >
      <Text style={styles.heading}>{isResolved ? 'Ticket Resolved' : 'Status Updated'}</Text>

      <Text style={styles.paragraph}>
        Hi <strong>{userName}</strong>, the status of your support ticket has been updated.
      </Text>

      <Section style={styles.dataCard}>
        <Text style={styles.label}>{ticketTitle}</Text>
        <Section style={{ marginTop: '12px' }}>
          <span style={{ ...styles.badge, backgroundColor: '#f1f5f9', color: '#64748b' }}>
            {statusLabels[oldStatus] ?? oldStatus}
          </span>
          <span style={{ margin: '0 8px', color: '#94a3b8' }}>→</span>
          <span style={styles.badgeAccent}>{statusLabels[newStatus] ?? newStatus}</span>
        </Section>
      </Section>

      {isResolved && (
        <Text style={styles.paragraph}>
          If your issue isn't fully resolved, you can reopen the ticket by replying from the
          dashboard.
        </Text>
      )}

      <Section style={styles.buttonCenter}>
        <Button href={ticketUrl} style={styles.button}>
          View Ticket
        </Button>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        This notification was sent from your {organizationName} support dashboard.
      </Text>
    </EmailLayout>
  );
}
