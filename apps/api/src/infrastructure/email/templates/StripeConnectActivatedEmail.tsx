import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface StripeConnectActivatedEmailProps {
  organizationName: string;
}

export function StripeConnectActivatedEmail({ organizationName }: StripeConnectActivatedEmailProps) {
  return (
    <EmailLayout
      preview={`Payments are now live for ${organizationName} — start accepting donations`}
      banner={{ text: 'Payments Activated', style: styles.bannerSuccess }}
      footerText="DonorLens Payments"
    >
      <Text style={styles.heading}>You're ready to accept payments.</Text>
      <Text style={styles.paragraph}>
        Congratulations! <strong>{organizationName}</strong>'s payment processing is fully
        configured and live. Your supporters can now give securely through DonorLens.
      </Text>

      <Section style={styles.successBox}>
        Your Stripe account has been verified and connected. All payment features are now
        unlocked for your organization.
      </Section>

      <Hr style={styles.hr} />

      <Text style={styles.subheading}>What you can do now</Text>

      <Section style={styles.dataCard}>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={styles.tableLabel}>Online Donations</td>
              <td style={styles.tableValue}>
                Accept one-time and recurring donations with secure card processing
              </td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Event Tickets</td>
              <td style={styles.tableValue}>
                Sell tickets for fundraising events with automatic receipt generation
              </td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>Campaign Pages</td>
              <td style={styles.tableValue}>
                Collect contributions directly through your campaign fundraising pages
              </td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Hr style={styles.hr} />

      <Text style={styles.subheading}>About payouts</Text>
      <Text style={styles.paragraph}>
        Funds collected through DonorLens are deposited directly into your linked bank account
        on a rolling basis. The standard payout schedule is 2 business days after each
        successful charge. You can view payout details at any time from your Stripe dashboard.
      </Text>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        All transactions are processed securely through Stripe and are PCI-DSS compliant.
        Donors receive automatic receipts for every contribution. If you need to adjust your
        payout schedule or bank details, you can do so from the Billing page in your dashboard.
      </Text>
    </EmailLayout>
  );
}
