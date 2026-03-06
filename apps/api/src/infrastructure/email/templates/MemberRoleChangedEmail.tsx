import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface MemberRoleChangedEmailProps {
  memberName: string;
  organizationName: string;
  oldRole: string;
  newRole: string;
}

export function MemberRoleChangedEmail({ memberName, organizationName, oldRole, newRole }: MemberRoleChangedEmailProps) {
  return (
    <EmailLayout
      preview={`Your role in ${organizationName} has been updated to ${newRole}`}
      banner={{ text: 'Role Updated', style: styles.bannerInfo }}
    >
      <Text style={styles.greeting}>Hi {memberName},</Text>
      <Text style={styles.paragraph}>
        Your role in <strong>{organizationName}</strong> has been updated.
      </Text>

      <Section style={styles.infoBox}>
        <table style={{ width: '100%', borderCollapse: 'collapse' as const }}>
          <tbody>
            <tr>
              <td style={{ padding: '4px 0', fontSize: '13px', color: styles.brand.infoText }}>
                <Text style={{ ...styles.label, color: styles.brand.infoText, margin: '0 0 2px' }}>Previous Role</Text>
                <Text style={{ margin: 0, fontSize: '16px', fontWeight: 600, textDecoration: 'line-through' as const, opacity: 0.6 }}>
                  {oldRole}
                </Text>
              </td>
            </tr>
            <tr>
              <td style={{ padding: '12px 0 4px', fontSize: '13px', color: styles.brand.infoText }}>
                <Text style={{ ...styles.label, color: styles.brand.infoText, margin: '0 0 2px' }}>New Role</Text>
                <Text style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                  {newRole}
                </Text>
              </td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        This change may affect which features and data you can access within{' '}
        <strong>{organizationName}</strong>. If you have questions about your updated permissions,
        please reach out to your organization administrator.
      </Text>
    </EmailLayout>
  );
}
