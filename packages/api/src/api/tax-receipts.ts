import { apiClient, API_BASE_URL } from '../client.js';
import type { ReceiptSettings, UpdateReceiptSettingsInput, TaxReceiptLogEntry, ReceiptLogFilters, YearEndPreview, BatchStatus } from '../types/tax-receipts.js';

const BASE = '/api/tax-receipts';

export const taxReceiptApi = {
  getSettings(): Promise<ReceiptSettings> {
    return apiClient.get<ReceiptSettings>(`${BASE}/settings`);
  },

  updateSettings(data: UpdateReceiptSettingsInput): Promise<ReceiptSettings> {
    return apiClient.put<ReceiptSettings>(`${BASE}/settings`, data);
  },

  async getLog(filters: ReceiptLogFilters = {}): Promise<TaxReceiptLogEntry[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.contactId) params.set('contactId', filters.contactId);
    if (filters.fiscalYear) params.set('fiscalYear', String(filters.fiscalYear));
    if (filters.receiptType) params.set('receiptType', filters.receiptType);
    const qs = params.toString();
    const data = await apiClient.get<TaxReceiptLogEntry[]>(`${BASE}/log${qs ? `?${qs}` : ''}`);
    return Array.isArray(data) ? data : [];
  },

  async downloadReceipt(donationId: string): Promise<string> {
    const response = await fetch(`${API_BASE_URL}${BASE}/${donationId}/receipt.pdf`, {
      credentials: 'include',
    });
    if (!response.ok) throw new Error('Failed to download receipt');
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },

  sendReceipt(donationId: string): Promise<{ sentTo: string }> {
    return apiClient.post<{ sentTo: string }>(`${BASE}/${donationId}/send`, {});
  },

  getYearEndPreview(year: number): Promise<YearEndPreview> {
    return apiClient.get<YearEndPreview>(`${BASE}/year-end/${year}/preview`);
  },

  async downloadYearEndReceipt(year: number, contactId: string): Promise<string> {
    const response = await fetch(`${API_BASE_URL}${BASE}/year-end/${year}/${contactId}/receipt.pdf`, {
      credentials: 'include',
    });
    if (!response.ok) throw new Error('Failed to download year-end receipt');
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },

  sendYearEndReceipt(year: number, contactId: string): Promise<{ sentTo: string }> {
    return apiClient.post<{ sentTo: string }>(`${BASE}/year-end/${year}/${contactId}/send`, {});
  },

  startBatchGeneration(year: number, contactIds?: string[]): Promise<{ batchId: string }> {
    return apiClient.post<{ batchId: string }>(`${BASE}/year-end/${year}/batch`, { contactIds });
  },

  getBatchStatus(year: number, batchId: string): Promise<BatchStatus> {
    return apiClient.get<BatchStatus>(`${BASE}/year-end/${year}/batch/${batchId}/status`);
  },
};
