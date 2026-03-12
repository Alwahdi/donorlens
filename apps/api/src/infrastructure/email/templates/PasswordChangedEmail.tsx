import * as React from 'react';
import { Hr, Section, Text } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface PasswordChangedEmailProps {
  name: string;
}

const securityIcon: React.CSSProperties = {
  fontSize: '40px',
  textAlign: 'center' as const,
  margin: '0 0 8px',
  lineHeight: 1,
};

const timestampText: React.CSSProperties = {
  color: styles.brand.slateMuted,
  fontSize: '12px',
  textAlign: 'center' as const,
  margin: '0 0 24px',
};

export function PasswordChangedEmail({ name }: PasswordChangedEmailProps) {
  return (
    <EmailLayout
      preview="Security alert — your DonorLens password was changed"
      banner={{ text: '\u26A0  Security Alert', style: styles.bannerWarning }}
    >
      <Text style={securityIcon}>{'\u{1F512}'}</Text>

      <Text style={{ ...styles.heading, textAlign: 'center' as const }}>Password Changed</Text>

      <Text style={timestampText}>
        {new Date().toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })}
      </Text>

      <Text style={styles.greeting}>Hi {name},</Text>

      <Text style={styles.paragraph}>
        Your DonorLens password was successfully changed. As a security precaution, all other active
        sessions have been signed out.
      </Text>

      <Section style={styles.warningBox}>
        <Text style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, fontWeight: 600 }}>
          {'\u26A0'} All active sessions have been revoked
        </Text>
        <Text style={{ margin: '8px 0 0', fontSize: '13px', lineHeight: 1.6 }}>
          You will need to sign in again on all your devices using your new password.
        </Text>
      </Section>

      <Hr style={styles.hr} />

      <Section style={styles.errorBox}>
        <Text style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, fontWeight: 600 }}>
          Didn't make this change?
        </Text>
        <Text style={{ margin: '8px 0 0', fontSize: '13px', lineHeight: 1.6 }}>
          If you did not change your password, your account may be compromised. Reset your password
          immediately and contact our support team at <strong>support@donorlens.ai</strong>.
        </Text>
      </Section>

      <Hr style={styles.hr} />

      <Text style={styles.paragraphSmall}>
        This is an automated security notification from DonorLens. This email cannot be unsubscribed
        from as it relates to your account security.
      </Text>
    </EmailLayout>
  );
}
