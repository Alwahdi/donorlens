import * as React from 'react';
import { Section, Text, Button, Hr, Link } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface VerificationApprovedEmailProps {
  organizationName: string;
  dashboardUrl: string;
}

export function VerificationApprovedEmail({ organizationName, dashboardUrl }: VerificationApprovedEmailProps) {
  return (
    <EmailLayout
      preview={`${organizationName} is now verified on DonorLens`}
      banner={{ text: 'Verified', style: styles.bannerSuccess }}
    >
      <Text style={styles.heading}>Congratulations!</Text>
      <Text style={styles.paragraph}>
        <strong>{organizationName}</strong> has been successfully verified. Your organization is now
        fully activated on DonorLens with access to the complete platform.
      </Text>

      <Section style={styles.successBox}>
        Your verification is complete. All platform features are now unlocked and ready to use.
      </Section>

      <Text style={styles.subheading}>What you can do now</Text>

      <Section style={styles.dataCard}>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={styles.tableLabel}>Accept Donations</td>
              <td style={styles.tableValue}>Receive one-time and recurring contributions securely</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Sell Event Tickets</td>
              <td style={styles.tableValue}>Create events with paid and free ticket tiers</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Run Campaigns</td>
              <td style={styles.tableValue}>Launch fundraising campaigns with real-time tracking</td>
            </tr>
            <tr>
              <td style={{ ...styles.tableLabel, borderBottom: 'none' }}>Generate Reports</td>
              <td style={{ ...styles.tableValue, borderBottom: 'none' }}>Access donor analytics and financial reporting</td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Section style={styles.buttonCenter}>
        <Button href={dashboardUrl} style={styles.button}>Go to Dashboard</Button>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        Need help getting started? Visit our{' '}
        <Link href="https://docs.donorlens.ai" style={styles.link}>documentation</Link>{' '}
        or reach out to{' '}
        <Link href="mailto:support@donorlens.ai" style={styles.link}>support@donorlens.ai</Link>.
      </Text>
    </EmailLayout>
  );
}
