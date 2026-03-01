import * as React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface MemberRoleChangedEmailProps {
  memberName: string;
  organizationName: string;
  oldRole: string;
  newRole: string;
}

export function MemberRoleChangedEmail({ memberName, organizationName, oldRole, newRole }: MemberRoleChangedEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Your role has changed in {organizationName}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Heading style={styles.heading}>Role Updated</Heading>
          <Text style={styles.paragraph}>Hi {memberName},</Text>
          <Section style={styles.infoBox}>
            Your role in <strong>{organizationName}</strong> has been changed from{' '}
            <strong>{oldRole}</strong> to <strong>{newRole}</strong>.
          </Section>
          <Text style={styles.paragraph}>
            This change may affect your permissions within the organization.
          </Text>
          <Hr style={styles.hr} />
          <Text style={styles.footer}>This is an automated notification from DonorLens.</Text>
        </Container>
      </Body>
    </Html>
  );
}
