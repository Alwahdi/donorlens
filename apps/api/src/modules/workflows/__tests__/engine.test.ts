import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WorkflowEngine } from '../engine.js';
import type { WorkflowStep } from '../types.js';

vi.mock('../repositories/workflow-run.repository.js', () => ({
  workflowRunRepository: {
    findById: vi.fn(),
    updateStep: vi.fn(),
    markCompleted: vi.fn(),
    markFailed: vi.fn(),
    setNextStepAt: vi.fn(),
    updateStatus: vi.fn(),
  },
}));

vi.mock('../repositories/workflow.repository.js', () => ({
  workflowRepository: {
    findById: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/observability/logger.js', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('../../contacts/service.js', () => ({
  contactService: {
    getContact: vi.fn().mockResolvedValue({
      id: 'contact-1',
      email: 'test@example.com',
      firstName: 'John',
      donorStatus: 'active',
      totalGiven: 5000,
    }),
    updateContact: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../../contacts/interaction.service.js', () => ({
  interactionService: {
    logInteraction: vi.fn().mockResolvedValue({ id: 'interaction-1' }),
  },
}));

vi.mock('../../../infrastructure/email/sendgrid.js', () => ({
  emailService: {
    send: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../../tasks/service.js', () => ({
  taskService: {
    createTask: vi.fn().mockResolvedValue({ id: 'task-1' }),
  },
}));

import { workflowRunRepository } from '../repositories/workflow-run.repository.js';
import { workflowRepository } from '../repositories/workflow.repository.js';

const mockRunRepo = workflowRunRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockRepo = workflowRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;

const RUN_ID = 'run-1';
const WORKFLOW_ID = 'wf-1';
const ORG_ID = 'org-1';

describe('WorkflowEngine', () => {
  let engine: WorkflowEngine;

  beforeEach(() => {
    vi.clearAllMocks();
    engine = new WorkflowEngine();
  });

  describe('executeStep — config validation', () => {
    it('rejects send_email step missing subject', async () => {
      const step: WorkflowStep = {
        id: 's1',
        type: 'send_email',
        label: 'Email',
        config: {},
      };
      const result = await engine.executeStep({ id: RUN_ID }, step, { email: 'a@b.com' });
      expect(result.success).toBe(false);
      expect(result.error).toContain('missing required config: subject');
    });

    it('rejects condition step missing field', async () => {
      const step: WorkflowStep = {
        id: 's1',
        type: 'condition',
        label: 'Check',
        config: { operator: 'eq', value: 'x' },
      };
      const result = await engine.executeStep({ id: RUN_ID }, step, {});
      expect(result.success).toBe(false);
      expect(result.error).toContain('missing required config: field');
    });

    it('rejects create_task step missing title', async () => {
      const step: WorkflowStep = {
        id: 's1',
        type: 'create_task',
        label: 'Task',
        config: {},
      };
      const result = await engine.executeStep({ id: RUN_ID, organizationId: ORG_ID }, step, {
        id: 'c1',
      });
      expect(result.success).toBe(false);
      expect(result.error).toContain('missing required config: title');
    });

    it('allows delay step with empty config', async () => {
      const step: WorkflowStep = {
        id: 's1',
        type: 'delay',
        label: 'Wait',
        config: {},
      };
      mockRunRepo.setNextStepAt.mockResolvedValueOnce(undefined);
      const result = await engine.executeStep({ id: RUN_ID }, step, null);
      expect(result.success).toBe(true);
    });
  });

  describe('executeStep — timeout', () => {
    it('times out slow steps', async () => {
      const step: WorkflowStep = {
        id: 's1',
        type: 'send_email',
        label: 'Slow Email',
        config: { subject: 'Test' },
      };
      // Mock emailService.send to hang
      const { emailService } = await import('../../../infrastructure/email/sendgrid.js');
      (emailService.send as any).mockImplementationOnce(
        () => new Promise((resolve) => setTimeout(resolve, 5000))
      );

      const result = await engine.executeStep(
        { id: RUN_ID },
        step,
        { email: 'a@b.com' },
        50 // 50ms timeout
      );
      expect(result.success).toBe(false);
      expect(result.error).toContain('timed out');
    });
  });

  describe('evaluateCondition', () => {
    it('evaluates eq correctly', () => {
      expect(
        engine.evaluateCondition(
          { field: 'donorStatus', operator: 'eq', value: 'active' },
          { donorStatus: 'active' }
        )
      ).toBe(true);
    });

    it('evaluates gt correctly', () => {
      expect(
        engine.evaluateCondition(
          { field: 'totalGiven', operator: 'gt', value: 1000 },
          { totalGiven: 5000 }
        )
      ).toBe(true);
    });

    it('evaluates contains correctly', () => {
      expect(
        engine.evaluateCondition(
          { field: 'email', operator: 'contains', value: '@example' },
          { email: 'test@example.com' }
        )
      ).toBe(true);
    });

    it('returns false for null contact', () => {
      expect(engine.evaluateCondition({ field: 'x', operator: 'eq', value: 'y' }, null)).toBe(
        false
      );
    });

    it('evaluates exists correctly', () => {
      expect(
        engine.evaluateCondition(
          { field: 'email', operator: 'exists', value: null },
          { email: 'a@b.com' }
        )
      ).toBe(true);
      expect(
        engine.evaluateCondition(
          { field: 'phone', operator: 'exists', value: null },
          { email: 'a@b.com' }
        )
      ).toBe(false);
    });
  });

  describe('advanceRun — contact context loading', () => {
    it('loads full contact record from service', async () => {
      const run = {
        id: RUN_ID,
        workflowId: WORKFLOW_ID,
        status: 'running',
        contactId: 'contact-1',
        organizationId: ORG_ID,
        currentStep: 0,
        stepResults: [],
      };
      const workflow = {
        id: WORKFLOW_ID,
        organizationId: ORG_ID,
        steps: [{ id: 's1', type: 'log_interaction', label: 'Log', config: {} }],
      };
      mockRunRepo.findById.mockResolvedValueOnce(run);
      mockRepo.findById.mockResolvedValueOnce(workflow);
      mockRunRepo.updateStep.mockResolvedValueOnce(undefined);
      mockRunRepo.markCompleted.mockResolvedValueOnce(undefined);

      await engine.advanceRun(RUN_ID);

      const { contactService } = await import('../../contacts/service.js');
      expect(contactService.getContact).toHaveBeenCalledWith(ORG_ID, 'contact-1');
    });
  });

  describe('advanceRun — condition branching', () => {
    it('executes trueBranch when condition is met', async () => {
      const steps: WorkflowStep[] = [
        {
          id: 'cond1',
          type: 'condition',
          label: 'Is Active?',
          config: { field: 'donorStatus', operator: 'eq', value: 'active' },
          trueBranch: [
            {
              id: 'log1',
              type: 'log_interaction',
              label: 'Log Active',
              config: {},
            },
          ],
          falseBranch: [
            {
              id: 'log2',
              type: 'log_interaction',
              label: 'Log Inactive',
              config: {},
            },
          ],
        },
      ];

      const run = {
        id: RUN_ID,
        workflowId: WORKFLOW_ID,
        status: 'running',
        contactId: 'contact-1',
        organizationId: ORG_ID,
        currentStep: 0,
        stepResults: [],
      };
      const workflow = { id: WORKFLOW_ID, organizationId: ORG_ID, steps };

      mockRunRepo.findById.mockResolvedValueOnce(run);
      mockRepo.findById.mockResolvedValueOnce(workflow);
      mockRunRepo.updateStep.mockResolvedValue(undefined);
      mockRunRepo.markCompleted.mockResolvedValue(undefined);

      await engine.advanceRun(RUN_ID);

      // updateStep should have been called with stepResults containing both
      // the condition result and the trueBranch result
      const lastCall = mockRunRepo.updateStep.mock.calls.at(-1);
      const stepResults = lastCall?.[2] as any[];
      expect(stepResults).toHaveLength(2);
      expect(stepResults[0].type).toBe('condition');
      expect(stepResults[0].result.conditionMet).toBe(true);
      expect(stepResults[1].type).toBe('log_interaction');
      expect(stepResults[1].branch).toBe('true');
    });
  });

  describe('advanceRun — updateContact uses run orgId', () => {
    it('passes org ID from run, not from contact', async () => {
      const steps: WorkflowStep[] = [
        {
          id: 'upd1',
          type: 'update_contact',
          label: 'Update',
          config: { fields: { donor_status: 'active' } },
        },
      ];

      const run = {
        id: RUN_ID,
        workflowId: WORKFLOW_ID,
        status: 'running',
        contactId: 'contact-1',
        organizationId: ORG_ID,
        currentStep: 0,
        stepResults: [],
      };
      const workflow = { id: WORKFLOW_ID, organizationId: ORG_ID, steps };

      mockRunRepo.findById.mockResolvedValueOnce(run);
      mockRepo.findById.mockResolvedValueOnce(workflow);
      mockRunRepo.updateStep.mockResolvedValue(undefined);
      mockRunRepo.markCompleted.mockResolvedValue(undefined);

      await engine.advanceRun(RUN_ID);

      const { contactService } = await import('../../contacts/service.js');
      expect(contactService.updateContact).toHaveBeenCalledWith(ORG_ID, 'contact-1', {
        donor_status: 'active',
      });
    });
  });
});
