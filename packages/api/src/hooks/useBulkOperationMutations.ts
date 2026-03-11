import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  bulkOperationsApi,
  type BulkContactUpdateInput,
  type BulkDeleteInput,
  type BulkTagInput,
  type BulkDonationUpdateInput,
} from '../api/bulk-operations';

export function useBulkOperationMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['bulk-operations'] });
  };

  const updateContacts = useMutation({
    mutationFn: (data: BulkContactUpdateInput) => bulkOperationsApi.updateContacts(data),
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ['donors'] });
    },
  });

  const deleteContacts = useMutation({
    mutationFn: (data: BulkDeleteInput) => bulkOperationsApi.deleteContacts(data),
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ['donors'] });
    },
  });

  const tagContacts = useMutation({
    mutationFn: (data: BulkTagInput) => bulkOperationsApi.tagContacts(data),
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ['donors'] });
    },
  });

  const updateDonations = useMutation({
    mutationFn: (data: BulkDonationUpdateInput) => bulkOperationsApi.updateDonations(data),
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ['donations'] });
    },
  });

  const deleteDonations = useMutation({
    mutationFn: (data: BulkDeleteInput) => bulkOperationsApi.deleteDonations(data),
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ['donations'] });
    },
  });

  return { updateContacts, deleteContacts, tagContacts, updateDonations, deleteDonations };
}
