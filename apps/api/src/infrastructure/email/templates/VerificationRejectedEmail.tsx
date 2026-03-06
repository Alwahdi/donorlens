import * as React from 'react';
import { Section, Text, Button, Hr, Link } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface VerificationRejectedEmailProps {
  organizationName: string;
  reason: string;
  resubmitUrl: string;
}

export function VerificationRejectedEmail({ organizationName, reason, resubmitUrl }: VerificationRejectedEmailProps) {
  return (
    <EmailLayout
      preview={`Verification update for ${organizationName}`}
      banner={{ text: 'Verification Update', style: styles.bannerError }}
      footerText="Need help? Contact support@donorlens.ai for personalized assistance."
    >
      <Text style={styles.heading}>Verification Update</Text>
      <Text style={styles.paragraph}>
        Thank you for submitting <strong>{organizationName}</strong> for verification.
        After reviewing your application, our team was unable to approve it at this time.
      </Text>

      <Section style={styles.errorBox}>
        <Text style={{ margin: '0 0 4px', fontWeight: 600, fontSize: '14px' }}>
          Reviewer Feedback
        </Text>
        <Text style={{ margin: 0, fontSize: '14px', lineHeight: 1.6 }}>
          {reason}
        </Text>
      </Section>

      <Text style={styles.subheading}>How to resolve this</Text>

      <Section style={styles.dataCard}>
        <Text style={{ ...styles.paragraph, margin: '0 0 12px' }}>
          Follow these steps to update and resubmit your application:
        </Text>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={{ ...styles.tableLabel, width: '24px', fontWeight: 700, color: styles.brand.navy }}>1.</td>
              <td style={styles.tableValue}>Review the feedback above carefully</td>
            </tr>
            <tr>
              <td style={{ ...styles.tableLabel, width: '24px', fontWeight: 700, color: styles.brand.navy }}>2.</td>
              <td style={styles.tableValue}>Update the relevant sections of your application</td>
            </tr>
            <tr>
              <td style={{ ...styles.tableLabel, width: '24px', fontWeight: 700, color: styles.brand.navy, borderBottom: 'none' }}>3.</td>
              <td style={{ ...styles.tableValue, borderBottom: 'none' }}>Submit for review again — our team will prioritize resubmissions</td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Section style={styles.buttonCenter}>
        <Button href={resubmitUrl} style={styles.button}>Update & Resubmit</Button>
      </Section>

      <Hr style={styles.hrLight} />

      <Section style={styles.infoBox}>
        <Text style={{ margin: 0, fontSize: '13px', lineHeight: 1.6 }}>
          There is no limit to how many times you can resubmit. Most organizations are approved
          on their second attempt. If you believe this decision was made in error, please contact
          our team directly.
        </Text>
      </Section>

      <Text style={styles.paragraphSmall}>
        Questions or need guidance?{' '}
        <Link href="mailto:support@donorlens.ai" style={styles.link}>support@donorlens.ai</Link>{' '}
        — we are here to help you through the process.
      </Text>
    </EmailLayout>
  );
}
