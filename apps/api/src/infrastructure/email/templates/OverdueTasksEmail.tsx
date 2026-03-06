import * as React from 'react';
import { Section, Text, Hr } from '@react-email/components';
import { EmailLayout } from './EmailLayout.js';
import * as styles from './shared-styles.js';

export interface OverdueTasksEmailProps {
  userName: string;
  taskCount: number;
  tasks: Array<{ title: string; dueDate: string }>;
}

export function OverdueTasksEmail({ userName, taskCount, tasks }: OverdueTasksEmailProps) {
  const hiddenCount = taskCount - tasks.length;

  return (
    <EmailLayout
      preview={`You have ${taskCount} overdue task${taskCount === 1 ? '' : 's'} requiring attention`}
      banner={{ text: 'Action Required', style: styles.bannerWarning }}
    >
      <Text style={styles.greeting}>Hi {userName},</Text>

      <Section style={styles.warningBox}>
        <Text style={{ margin: 0, fontSize: '14px' }}>
          You have <strong>{taskCount}</strong> overdue task{taskCount === 1 ? '' : 's'} that{' '}
          {taskCount === 1 ? 'needs' : 'need'} your attention. Please review and complete{' '}
          {taskCount === 1 ? 'it' : 'them'} at your earliest convenience.
        </Text>
      </Section>

      <Section style={styles.dataCard}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.tableHeaderCell}>Task</th>
              <th style={{ ...styles.tableHeaderCell, width: '30%' }}>Due Date</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task, i) => (
              <tr key={i}>
                <td style={styles.tableValue}>{task.title}</td>
                <td style={{ ...styles.tableValue, color: styles.brand.error, fontWeight: 500 }}>
                  {task.dueDate}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {hiddenCount > 0 && (
          <Text style={{ ...styles.paragraphSmall, marginTop: '12px', marginBottom: 0 }}>
            ...and {hiddenCount} more overdue task{hiddenCount === 1 ? '' : 's'}
          </Text>
        )}
      </Section>

      <Hr style={styles.hrLight} />

      <Text style={styles.paragraphSmall}>
        This is an automated reminder from DonorLens. Log in to your dashboard to manage your tasks.
      </Text>
    </EmailLayout>
  );
}
