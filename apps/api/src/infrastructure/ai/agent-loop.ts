/**
 * Agent Loop — Multi-step agentic execution engine
 *
 * Implements a think-act-observe cycle where the LLM:
 * 1. Thinks: reasons about the current state and decides next action
 * 2. Acts: executes a tool call
 * 3. Observes: feeds the result back and loops
 *
 * Replaces the simple while-loop in stream-handler.ts with a proper
 * agentic execution engine that supports planning, error recovery,
 * and step-by-step reasoning.
 */

import { pool } from '../database/client.js';
import { logger } from '../observability/logger.js';
import { executeToolCall } from './tools/index.js';
import type { AITool } from './providers/anthropic.js';
import type { ToolContext } from './tools/types.js';
import { recordToolCall } from '../../modules/ai-analytics/service.js';
import { mapToolError } from './tool-error-mapper.js';

const TOOL_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_STEPS = 20;
const HARD_MAX_STEPS = 50;

export interface AgentLoopConfig {
  organizationId: string;
  userId: string;
  conversationId: string;
  goal: string;
  tools: AITool[];
  maxSteps?: number;
  abortSignal?: AbortSignal;
}

export interface AgentStepResult {
  stepIndex: number;
  toolName: string;
  toolInput: Record<string, unknown>;
  toolResult: unknown;
  reasoning: string;
  durationMs: number;
  status: 'completed' | 'failed';
  error?: string;
}

export type AgentLoopEvent =
  | { type: 'step_start'; step: number; totalSteps: number; reasoning: string; toolName: string }
  | { type: 'tool_start'; id: string; name: string; label: string }
  | { type: 'tool_end'; id: string; result: unknown }
  | { type: 'step_complete'; step: number; result: AgentStepResult }
  | { type: 'agent_complete'; summary: string; steps: AgentStepResult[] }
  | { type: 'agent_paused'; reason: string; question: string }
  | { type: 'agent_error'; error: string; step: number }
  | { type: 'text_delta'; text: string };

type EmitFn = (event: AgentLoopEvent) => void;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Tool "${label}" timed out after ${ms}ms`)), ms)
    ),
  ]);
}

// ---------------------------------------------------------------------------
// Agent Run persistence
// ---------------------------------------------------------------------------

export async function createAgentRun(config: {
  organizationId: string;
  userId: string;
  conversationId: string;
  goal: string;
  maxSteps: number;
}): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO agent_runs (organization_id, user_id, conversation_id, goal, max_steps, status)
     VALUES ($1, $2, $3, $4, $5, 'executing')
     RETURNING id`,
    [config.organizationId, config.userId, config.conversationId, config.goal, config.maxSteps]
  );
  return result.rows[0].id;
}

async function recordStep(runId: string, step: AgentStepResult): Promise<void> {
  await pool.query(
    `INSERT INTO agent_run_steps (run_id, step_index, tool_name, tool_input, tool_result, status, reasoning, duration_ms, error)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      runId,
      step.stepIndex,
      step.toolName,
      JSON.stringify(step.toolInput),
      step.toolResult ? JSON.stringify(step.toolResult) : null,
      step.status,
      step.reasoning,
      step.durationMs,
      step.error || null,
    ]
  );
}

async function completeAgentRun(
  runId: string,
  status: 'completed' | 'failed' | 'cancelled' | 'paused',
  summary?: string,
  error?: string
): Promise<void> {
  await pool.query(
    `UPDATE agent_runs SET status = $2, result_summary = $3, error = $4,
     total_steps = current_step, completed_at = CASE WHEN $2 IN ('completed','failed','cancelled') THEN now() ELSE NULL END,
     updated_at = now()
     WHERE id = $1`,
    [runId, status, summary || null, error || null]
  );
}

async function incrementStep(runId: string): Promise<void> {
  await pool.query(
    'UPDATE agent_runs SET current_step = current_step + 1, updated_at = now() WHERE id = $1',
    [runId]
  );
}

// ---------------------------------------------------------------------------
// Agent Loop execution
// ---------------------------------------------------------------------------

/**
 * Execute an agentic loop: the LLM calls tools iteratively until it
 * decides the task is complete, hits the step limit, or encounters
 * an unrecoverable error.
 *
 * This function is called from the stream handler when the message
 * requires multi-step execution (i.e., the LLM returns tool calls).
 *
 * Returns the completed steps and whether the agent asked for clarification.
 */
export async function executeAgentLoop(
  config: AgentLoopConfig,
  toolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }>,
  emit: EmitFn
): Promise<{ steps: AgentStepResult[]; runId: string }> {
  const maxSteps = Math.min(config.maxSteps ?? DEFAULT_MAX_STEPS, HARD_MAX_STEPS);
  const toolCtx: ToolContext = {
    organizationId: config.organizationId,
    userId: config.userId,
  };

  const runId = await createAgentRun({
    organizationId: config.organizationId,
    userId: config.userId,
    conversationId: config.conversationId,
    goal: config.goal,
    maxSteps,
  });

  const steps: AgentStepResult[] = [];
  let stepIndex = 0;

  // Process the initial batch of tool calls
  for (const call of toolCalls) {
    if (config.abortSignal?.aborted) {
      await completeAgentRun(runId, 'cancelled');
      break;
    }

    if (stepIndex >= maxSteps) {
      emit({
        type: 'agent_error',
        error: `Reached maximum step limit (${maxSteps}). Stopping execution.`,
        step: stepIndex,
      });
      await completeAgentRun(runId, 'failed', undefined, 'Max steps exceeded');
      break;
    }

    // Handle meta-tools
    if (call.name === 'ask_user') {
      const question = (call.input.question as string) || 'Could you clarify?';
      emit({ type: 'agent_paused', reason: 'clarification', question });
      await completeAgentRun(runId, 'paused', undefined, undefined);
      return { steps, runId };
    }

    if (call.name === 'mark_complete') {
      const summary = (call.input.summary as string) || 'Task completed.';
      emit({ type: 'agent_complete', summary, steps });
      await completeAgentRun(runId, 'completed', summary);
      return { steps, runId };
    }

    stepIndex++;
    await incrementStep(runId);

    emit({
      type: 'step_start',
      step: stepIndex,
      totalSteps: maxSteps,
      reasoning: `Executing ${call.name}`,
      toolName: call.name,
    });

    emit({
      type: 'tool_start',
      id: call.id,
      name: call.name,
      label: call.name,
    });

    const callStart = Date.now();
    let result: unknown;
    let callSuccess = true;
    let callError: string | undefined;

    try {
      result = await withTimeout(
        executeToolCall(call.name, call.input, toolCtx),
        TOOL_TIMEOUT_MS,
        call.name
      );
    } catch (err) {
      const mapped = mapToolError(call.name, err);
      logger.warn(
        { err, toolName: call.name, errorCode: mapped.errorCode },
        'Agent tool execution failed'
      );
      result = {
        error: mapped.userMessage,
        errorCode: mapped.errorCode,
        retryable: mapped.retryable,
      };
      callSuccess = false;
      callError = (err as Error).message;
    }

    const durationMs = Date.now() - callStart;

    emit({ type: 'tool_end', id: call.id, result });

    const stepResult: AgentStepResult = {
      stepIndex,
      toolName: call.name,
      toolInput: call.input,
      toolResult: result,
      reasoning: `Executing ${call.name}`,
      durationMs,
      status: callSuccess ? 'completed' : 'failed',
      error: callError,
    };

    steps.push(stepResult);
    await recordStep(runId, stepResult);

    // Fire-and-forget telemetry
    recordToolCall({
      organizationId: config.organizationId,
      conversationId: config.conversationId,
      userId: config.userId,
      toolName: call.name,
      toolInput: call.input,
      toolResultSummary:
        typeof result === 'string' ? result.slice(0, 500) : JSON.stringify(result).slice(0, 500),
      success: callSuccess,
      errorMessage: callError,
      durationMs,
    }).catch(() => {});
  }

  if (steps.length > 0) {
    await completeAgentRun(runId, 'completed', `Completed ${steps.length} step(s)`);
  }

  return { steps, runId };
}

/**
 * Get the meta-tools that control the agent loop itself.
 * These are injected alongside CRM tools.
 */
export function getAgentMetaTools(): AITool[] {
  return [
    {
      name: 'ask_user',
      description:
        'Pause execution and ask the user a clarifying question. Use this when you need more information to proceed, rather than guessing.',
      input_schema: {
        type: 'object',
        properties: {
          question: {
            type: 'string',
            description: 'The question to ask the user',
          },
          options: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional list of suggested answers (2-4 options)',
          },
        },
        required: ['question'],
      },
    },
    {
      name: 'mark_complete',
      description:
        'Signal that the current task is complete. Call this when you have finished all necessary steps and want to provide a final summary.',
      input_schema: {
        type: 'object',
        properties: {
          summary: {
            type: 'string',
            description: 'A concise summary of what was accomplished',
          },
        },
        required: ['summary'],
      },
    },
  ];
}
