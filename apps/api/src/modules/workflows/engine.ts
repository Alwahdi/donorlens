import { workflowRunRepository } from './repositories/workflow-run.repository.js';
import { workflowRepository } from './repositories/workflow.repository.js';
import type { WorkflowStep } from './types.js';

export class WorkflowEngine {
  async executeStep(
    run: any,
    step: WorkflowStep,
    contact: any
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    try {
      switch (step.type) {
        case 'send_email':
          return await this.executeSendEmail(step, contact);
        case 'create_task':
          return await this.executeCreateTask(step, run, contact);
        case 'delay':
          return await this.executeDelay(step, run);
        case 'condition':
          return await this.executeCondition(step, run, contact);
        case 'update_contact':
          return await this.executeUpdateContact(step, contact);
        case 'log_interaction':
          return await this.executeLogInteraction(step, run, contact);
        default:
          return { success: false, error: `Unknown step type: ${step.type}` };
      }
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async advanceRun(runId: string): Promise<void> {
    const run = await workflowRunRepository.findById(runId);
    if (!run) return;

    const status = run.status ?? (run as any).status;
    if (status !== 'running' && status !== 'approved') return;

    if (status === 'approved') {
      await workflowRunRepository.updateStatus(runId, 'running');
    }

    const workflow = await workflowRepository.findById(run.workflowId ?? run.workflow_id);
    if (!workflow) {
      await workflowRunRepository.markFailed(runId, 'Workflow not found');
      return;
    }

    const steps: WorkflowStep[] =
      typeof workflow.steps === 'string' ? JSON.parse(workflow.steps) : workflow.steps;
    const currentStep = run.currentStep ?? run.current_step ?? 0;

    if (currentStep >= steps.length) {
      await workflowRunRepository.markCompleted(runId);
      return;
    }

    const step = steps[currentStep]!;
    const contactId = run.contactId ?? run.contact_id;

    const contact = contactId ? { id: contactId } : null;
    const result = await this.executeStep(run, step, contact);

    const stepResults =
      typeof run.stepResults === 'string'
        ? JSON.parse(run.stepResults)
        : (run.stepResults ?? run.step_results ?? []);

    stepResults.push({
      stepId: step.id,
      type: step.type,
      ...result,
      executedAt: new Date().toISOString(),
    });

    if (step.type === 'delay' && result.success) {
      await workflowRunRepository.updateStep(runId, currentStep, stepResults);
      return;
    }

    if (!result.success) {
      await workflowRunRepository.updateStep(runId, currentStep, stepResults);
      await workflowRunRepository.markFailed(runId, result.error || 'Step execution failed');
      return;
    }

    const nextStep = currentStep + 1;
    await workflowRunRepository.updateStep(runId, nextStep, stepResults);

    if (nextStep >= steps.length) {
      await workflowRunRepository.markCompleted(runId);
    }
  }

  evaluateCondition(
    condition: { field: string; operator: string; value: any },
    contact: any
  ): boolean {
    if (!contact) return false;
    const contactValue = contact[condition.field];
    switch (condition.operator) {
      case 'eq':
        return contactValue === condition.value;
      case 'neq':
        return contactValue !== condition.value;
      case 'gt':
        return Number(contactValue) > Number(condition.value);
      case 'gte':
        return Number(contactValue) >= Number(condition.value);
      case 'lt':
        return Number(contactValue) < Number(condition.value);
      case 'lte':
        return Number(contactValue) <= Number(condition.value);
      case 'contains':
        return String(contactValue ?? '').includes(String(condition.value));
      case 'exists':
        return contactValue != null;
      default:
        return false;
    }
  }

  private async executeSendEmail(
    step: WorkflowStep,
    contact: any
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    const { emailService } = await import('../../infrastructure/email/sendgrid.js');
    const email = contact?.email;
    if (!email) return { success: false, error: 'Contact has no email address' };

    await emailService.send({
      to: email,
      subject: step.config.subject || 'Notification',
      html: step.config.html || `<p>${step.config.subject || 'Notification'}</p>`,
    });
    return { success: true, result: { sentTo: email } };
  }

  private async executeCreateTask(
    step: WorkflowStep,
    run: any,
    contact: any
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    const { taskService } = await import('../tasks/service.js');
    const orgId = run.organizationId ?? run.organization_id;
    const userId = run.createdBy ?? run.created_by;

    const dueDate = step.config.dueInDays
      ? new Date(Date.now() + step.config.dueInDays * 86400000).toISOString()
      : undefined;

    const task = await taskService.createTask(
      orgId,
      {
        title: step.config.title || 'Automated Task',
        description: step.config.description,
        priority: step.config.priority || 'medium',
        dueDate: dueDate,
        contactId: contact?.id,
        tags: step.config.tags || [],
        metadata: {},
      },
      userId,
      'automation',
      run.workflowId ?? run.workflow_id
    );
    return { success: true, result: { taskId: task.id } };
  }

  private async executeDelay(
    step: WorkflowStep,
    run: any
  ): Promise<{ success: boolean; result?: any }> {
    const duration = step.config.duration || 1;
    const unit = step.config.unit || 'days';
    const multipliers: Record<string, number> = {
      minutes: 60000,
      hours: 3600000,
      days: 86400000,
    };
    const ms = duration * (multipliers[unit] || 86400000);
    const nextStepAt = new Date(Date.now() + ms);

    await workflowRunRepository.setNextStepAt(run.id, nextStepAt);
    return { success: true, result: { nextStepAt: nextStepAt.toISOString() } };
  }

  private async executeCondition(
    step: WorkflowStep,
    run: any,
    contact: any
  ): Promise<{ success: boolean; result?: any }> {
    const conditionMet = this.evaluateCondition(step.config as any, contact);
    return { success: true, result: { conditionMet, branch: conditionMet ? 'true' : 'false' } };
  }

  private async executeUpdateContact(
    step: WorkflowStep,
    contact: any
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    if (!contact?.id) return { success: false, error: 'No contact to update' };
    const { contactService } = await import('../contacts/service.js');
    const fields = step.config.fields || {};
    await (contactService as any).updateContact(contact.organizationId, contact.id, fields);
    return { success: true, result: { updatedFields: Object.keys(fields) } };
  }

  private async executeLogInteraction(
    step: WorkflowStep,
    run: any,
    contact: any
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    if (!contact?.id) return { success: false, error: 'No contact for interaction log' };
    const { interactionService } = await import('../contacts/interaction.service.js');
    const orgId = run.organizationId ?? run.organization_id;
    const interaction = await (interactionService as any).logInteraction(orgId, {
      contact_id: contact.id,
      type: step.config.interactionType || 'note',
      subject: step.config.subject || 'Automated interaction',
      notes: step.config.notes || `Logged by workflow automation`,
    });
    return { success: true, result: { interactionId: interaction.id } };
  }
}

export const workflowEngine = new WorkflowEngine();
