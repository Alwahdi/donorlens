import { apiClient } from '../client.js';

export interface BulkOperation {
  id: string;
  type: string;
  resourceType: string;
  status: string;
  totalItems: number;
  processedItems: number;
  failedItems: number;
  createdAt: string;
  completedAt: string | null;
}

export interface BulkContactUpdateInput {
  contactIds: string[];
  updates: {
    donorStatus?: 'active' | 'lapsed' | 'prospect' | 'inactive';
    notes?: string;
  };
}

export interface BulkDeleteInput {
  ids: string[];
}

export interface BulkTagInput {
  contactIds: string[];
  tags: string[];
  action: 'add' | 'remove';
}

export interface BulkDonationUpdateInput {
  donationIds: string[];
  updates: {
    status?: string;
    notes?: string;
  };
}

export const bulkOperationsApi = {
  updateContacts(data: BulkContactUpdateInput): Promise<BulkOperation> {
    return apiClient.post('/api/bulk/contacts/update', data);
  },
  deleteContacts(data: BulkDeleteInput): Promise<BulkOperation> {
    return apiClient.post('/api/bulk/contacts/delete', data);
  },
  tagContacts(data: BulkTagInput): Promise<BulkOperation> {
    return apiClient.post('/api/bulk/contacts/tag', data);
  },
  updateDonations(data: BulkDonationUpdateInput): Promise<BulkOperation> {
    return apiClient.post('/api/bulk/donations/update', data);
  },
  deleteDonations(data: BulkDeleteInput): Promise<BulkOperation> {
    return apiClient.post('/api/bulk/donations/delete', data);
  },
  listOperations(): Promise<BulkOperation[]> {
    return apiClient.get('/api/bulk/operations');
  },
  getOperation(id: string): Promise<BulkOperation> {
    return apiClient.get(`/api/bulk/operations/${id}`);
  },
};
