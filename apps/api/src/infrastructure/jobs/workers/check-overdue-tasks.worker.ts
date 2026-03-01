import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { sql } from 'kysely';
import { eventBus } from '../../events/bus.js';
import { DomainEvents } from '../../events/domain-events.js';
import { logger } from '../../observability/logger.js';

queues.emails.process('check-overdue-tasks', async (_job: Job) => {
  const orgs = await db
    .selectFrom('organizations')
    .select(['id'])
    .execute();

  let totalOverdue = 0;

  for (const org of orgs) {
    const overdueTasks = await db
      .selectFrom('tasks' as any)
      .where('organization_id', '=', org.id)
      .where('due_date', '<', sql`NOW()`)
      .where('status', 'not in', ['completed', 'canceled'])
      .selectAll()
      .orderBy('due_date', 'asc')
      .execute();

    if (overdueTasks.length === 0) continue;

    totalOverdue += overdueTasks.length;

    for (const task of overdueTasks as any[]) {
      await eventBus.publish(DomainEvents.TASK_OVERDUE, {
        taskId: task.id,
        organizationId: org.id,
        title: task.title,
        dueDate: task.dueDate ?? task.due_date,
        assignedTo: task.assignedTo ?? task.assigned_to,
        contactId: task.contactId ?? task.contact_id,
      });
    }

    const assignees = new Map<string, any[]>();
    for (const task of overdueTasks as any[]) {
      const assignee = task.assignedTo ?? task.assigned_to;
      if (!assignee) continue;
      if (!assignees.has(assignee)) assignees.set(assignee, []);
      assignees.get(assignee)!.push(task);
    }

    for (const [userId, tasks] of assignees) {
      const user = await db
        .selectFrom('users')
        .where('id', '=', userId)
        .select(['email', 'full_name'])
        .executeTakeFirst();

      if (!user) continue;

      await queues.emails.add('send-email', {
        type: 'overdue-tasks',
        payload: {
          to: (user as any).email,
          userName: (user as any).fullName ?? (user as any).full_name ?? 'Team Member',
          taskCount: tasks.length,
          tasks: tasks.slice(0, 10).map((t: any) => ({
            title: t.title,
            dueDate: new Date(t.dueDate ?? t.due_date).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            }),
          })),
        },
      });
    }

    logger.info(
      { organizationId: org.id, overdueCount: overdueTasks.length },
      'Overdue tasks processed'
    );
  }

  logger.info({ totalOverdue }, 'Overdue task check completed');
});
