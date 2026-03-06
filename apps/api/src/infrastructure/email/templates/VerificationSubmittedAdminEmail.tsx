import * as React from 'react';
import { Section, Text, Button, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface VerificationSubmittedAdminEmailProps {
  organizationName: string;
  organizationId: string;
  reviewUrl: string;
}

export function VerificationSubmittedAdminEmail({ organizationName, organizationId, reviewUrl }: VerificationSubmittedAdminEmailProps) {
  return (
    <EmailLayout
      preview={`New verification request: ${organizationName}`}
      banner={{ text: 'Admin Review', style: styles.bannerNeutral }}
      footerText="DonorLens Admin Notification — this email is sent to platform administrators only."
    >
      <Text style={styles.heading}>New Verification Request</Text>
      <Text style={styles.paragraph}>
        A new organization has submitted their verification application and is awaiting review.
      </Text>

      <Section style={styles.dataCard}>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={styles.tableLabel}>Organization</td>
              <td style={{ ...styles.tableValue, fontWeight: 700 }}>{organizationName}</td>
            </tr>
            <tr>
              <td style={{ ...styles.tableLabel, borderBottom: 'none' }}>Organization ID</td>
              <td style={{ ...styles.tableValue, borderBottom: 'none', fontFamily: 'monospace', fontSize: '13px' }}>{organizationId}</td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Section style={styles.buttonCenter}>
        <Button href={reviewUrl} style={styles.secondaryButton}>Review Now</Button>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        This is an automated notification. Review the application in the admin panel to approve,
        reject, or request additional information from the applicant.
      </Text>
    </EmailLayout>
  );
}
