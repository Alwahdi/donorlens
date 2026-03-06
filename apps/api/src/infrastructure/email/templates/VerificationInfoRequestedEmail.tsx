import * as React from 'react';
import { Section, Text, Button, Hr, Link } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface VerificationInfoRequestedEmailProps {
  organizationName: string;
  notes: string;
  onboardingUrl: string;
}

export function VerificationInfoRequestedEmail({ organizationName, notes, onboardingUrl }: VerificationInfoRequestedEmailProps) {
  return (
    <EmailLayout
      preview={`Additional information needed for ${organizationName}`}
      banner={{ text: 'Additional Info Needed', style: styles.bannerInfo }}
      footerText="Need help? Contact support@donorlens.ai for personalized assistance."
    >
      <Text style={styles.heading}>We Need a Little More</Text>
      <Text style={styles.paragraph}>
        Your verification for <strong>{organizationName}</strong> is progressing well. Our review
        team just needs a few additional details before we can complete the process.
      </Text>

      <Section style={styles.infoBox}>
        <Text style={{ margin: '0 0 4px', fontWeight: 600, fontSize: '14px' }}>
          Reviewer Notes
        </Text>
        <Text style={{ margin: 0, fontSize: '14px', lineHeight: 1.6 }}>
          {notes}
        </Text>
      </Section>

      <Text style={styles.subheading}>What to do next</Text>
      <Text style={styles.paragraph}>
        Click the button below to return to your onboarding application. Update the sections
        referenced in the reviewer notes above, then resubmit. Your existing information is
        saved — you only need to update what was requested.
      </Text>

      <Section style={styles.buttonCenter}>
        <Button href={onboardingUrl} style={styles.button}>Update Information</Button>
      </Section>

      <Hr style={styles.hrLight} />

      <Section style={styles.dataCard}>
        <Text style={{ ...styles.label, margin: '0 0 8px' }}>Helpful Tips</Text>
        <table style={styles.table}>
          <tbody>
            <tr>
              <td style={styles.tableLabel}>Documents</td>
              <td style={styles.tableValue}>Ensure uploaded files are clear, legible, and current</td>
            </tr>
            <tr>
              <td style={styles.tableLabel}>EIN / Tax ID</td>
              <td style={styles.tableValue}>Double-check that your identification numbers match official records</td>
            </tr>
            <tr>
              <td style={{ ...styles.tableLabel, borderBottom: 'none' }}>Response Time</td>
              <td style={{ ...styles.tableValue, borderBottom: 'none' }}>Resubmissions are typically reviewed within 1-2 business days</td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Text style={styles.paragraphSmall}>
        Not sure what is needed?{' '}
        <Link href="mailto:support@donorlens.ai" style={styles.link}>support@donorlens.ai</Link>{' '}
        — our team can walk you through the specifics.
      </Text>
    </EmailLayout>
  );
}
