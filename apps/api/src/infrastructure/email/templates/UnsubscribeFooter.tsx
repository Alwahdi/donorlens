import * as React from 'react';
import { Link, Text } from '@react-email/components';
import * as styles from './shared-styles.js';

export interface UnsubscribeFooterProps {
  unsubscribeUrl?: string;
}

export function UnsubscribeFooter({ unsubscribeUrl }: UnsubscribeFooterProps) {
  if (!unsubscribeUrl) return null;

  return (
    <Text style={styles.unsubscribeLink}>
      <Link href={unsubscribeUrl} style={{ color: '#94a3b8', textDecoration: 'underline' }}>
        Unsubscribe from these emails
      </Link>
    </Text>
  );
}
