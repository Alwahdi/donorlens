import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface PledgeReminderEmailProps {
  donorName: string;
  amount: string;
  dueDate: string;
  pledgeTotal: string;
  organizationName: string;
  schedule: string;
  unsubscribeUrl?: string;
}

export function PledgeReminderEmail({
  donorName,
  amount,
  dueDate,
  pledgeTotal,
  organizationName,
  schedule,
  unsubscribeUrl,
}: PledgeReminderEmailProps) {
  const scheduleLabel =
    { one_time: 'One-Time', monthly: 'Monthly', quarterly: 'Quarterly', annual: 'Annual' }[
      schedule
    ] ?? schedule;

  return (
    <EmailLayout
      preview={`Pledge payment reminder — ${amount} due ${dueDate}`}
      banner={{ text: 'Payment Reminder', style: styles.bannerInfo }}
      unsubscribeUrl={unsubscribeUrl}
    >
      <Text style={styles.heading}>Upcoming Pledge Payment</Text>
      <Text style={styles.greeting}>Hi {donorName},</Text>
      <Text style={styles.paragraph}>
        This is a friendly reminder that your next pledge installment of <strong>{amount}</strong>{' '}
        to <strong>{organizationName}</strong> is due on <strong>{dueDate}</strong>.
      </Text>

      <Section style={styles.dataCard}>
        <Text style={styles.label}>Installment Details</Text>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={styles.tableLabel}>Amount Due</td>
              <td style={styles.tableValue}>{amount}</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Due Date</td>
              <td style={styles.tableValue}>{dueDate}</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Schedule</td>
              <td style={styles.tableValue}>{scheduleLabel}</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Total Pledge</td>
              <td style={styles.tableValue}>{pledgeTotal}</td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraph}>
        Thank you for your generous commitment to {organizationName}. Your support makes a real
        difference.
      </Text>

      <Text style={styles.paragraphSmall}>
        If you have any questions about your pledge, please contact {organizationName} directly.
      </Text>
    </EmailLayout>
  );
}
