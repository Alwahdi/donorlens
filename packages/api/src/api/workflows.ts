import { apiClient } from '../client';
import type {
  Workflow,
  WorkflowRecord,
  WorkflowRun,
  WorkflowRunRecord,
  WorkflowTemplate,
  WorkflowBatchStatus,
  CreateWorkflowInput,
  UpdateWorkflowInput,
  WorkflowListFilters,
} from '../types/workflows';
import { mapWorkflow, mapWorkflowRun } from '../types/workflows';

const BASE = '/api/workflows';

export const workflowApi = {
  async list(filters: WorkflowListFilters = {}): Promise<Workflow[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.trigger_type) params.set('trigger_type', filters.trigger_type);
    if (filters.search) params.set('search', filters.search);
    const qs = params.toString();
    const records = await apiClient.get<WorkflowRecord[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(records) ? records.map(mapWorkflow) : [];
  },

  async getById(id: string): Promise<Workflow> {
    const record = await apiClient.get<WorkflowRecord>(`${BASE}/${id}`);
    return mapWorkflow(record);
  },

  create(data: CreateWorkflowInput, idempotencyKey?: string): Promise<Workflow> {
    return apiClient
      .post<WorkflowRecord>(BASE, data, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapWorkflow);
  },

  update(id: string, data: UpdateWorkflowInput): Promise<Workflow> {
    return apiClient.put<WorkflowRecord>(`${BASE}/${id}`, data).then(mapWorkflow);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  activate(id: string): Promise<Workflow> {
    return apiClient.post<WorkflowRecord>(`${BASE}/${id}/activate`, {}).then(mapWorkflow);
  },

  pause(id: string): Promise<Workflow> {
    return apiClient.post<WorkflowRecord>(`${BASE}/${id}/pause`, {}).then(mapWorkflow);
  },

  duplicate(id: string, idempotencyKey?: string): Promise<Workflow> {
    return apiClient
      .post<WorkflowRecord>(
        `${BASE}/${id}/duplicate`,
        {},
        {
          headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
        }
      )
      .then(mapWorkflow);
  },

  trigger(
    id: string,
    contactId: string,
    contactIds?: string[],
    idempotencyKey?: string
  ): Promise<WorkflowRun> {
    return apiClient
      .post<WorkflowRunRecord>(
        `${BASE}/${id}/trigger`,
        { contactId, ...(contactIds?.length ? { contactIds } : {}) },
        {
          headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
        }
      )
      .then(mapWorkflowRun);
  },

  async getRuns(
    id: string,
    params: { page?: number; limit?: number } = {}
  ): Promise<WorkflowRun[]> {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', String(params.page));
    if (params.limit) searchParams.set('limit', String(params.limit));
    const qs = searchParams.toString();
    const records = await apiClient.get<WorkflowRunRecord[]>(
      `${BASE}/${id}/runs${qs ? `?${qs}` : ''}`
    );
    return Array.isArray(records) ? records.map(mapWorkflowRun) : [];
  },

  async getRun(runId: string): Promise<WorkflowRun> {
    const record = await apiClient.get<WorkflowRunRecord>(`${BASE}/runs/${runId}`);
    return mapWorkflowRun(record);
  },

  async getTemplates(): Promise<WorkflowTemplate[]> {
    return apiClient.get<WorkflowTemplate[]>(`${BASE}/templates`);
  },

  async listPendingRuns(): Promise<WorkflowRun[]> {
    const records = await apiClient.get<WorkflowRunRecord[]>(`${BASE}/runs/pending`);
    return Array.isArray(records) ? records.map(mapWorkflowRun) : [];
  },

  cancelRun(runId: string): Promise<WorkflowRun> {
    return apiClient.patch<WorkflowRunRecord>(`${BASE}/runs/${runId}/cancel`).then(mapWorkflowRun);
  },

  approveRun(runId: string): Promise<WorkflowRun> {
    return apiClient.patch<WorkflowRunRecord>(`${BASE}/runs/${runId}/approve`).then(mapWorkflowRun);
  },

  rejectRun(runId: string): Promise<WorkflowRun> {
    return apiClient.patch<WorkflowRunRecord>(`${BASE}/runs/${runId}/reject`).then(mapWorkflowRun);
  },

  async getBatchStatus(batchId: string): Promise<WorkflowBatchStatus> {
    const result = await apiClient.get<any>(`${BASE}/batches/${batchId}`);
    return {
      batchId: result.batchId ?? result.batch_id,
      totalRuns: result.totalRuns ?? result.total_runs,
      statusCounts: result.statusCounts ?? result.status_counts ?? {},
      runs: Array.isArray(result.runs) ? result.runs.map(mapWorkflowRun) : [],
    };
  },
};
