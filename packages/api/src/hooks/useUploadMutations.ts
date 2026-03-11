import { useMutation } from '@tanstack/react-query';
import { uploadApi } from '../api/uploads';
import type { UploadPurpose } from '../types/uploads';

export function useUploadMutations() {
  const upload = useMutation({
    mutationFn: ({
      file,
      purpose,
      entityId,
    }: {
      file: File;
      purpose?: UploadPurpose;
      entityId?: string;
    }) => uploadApi.upload(file, purpose, entityId),
  });

  const remove = useMutation({
    mutationFn: (id: string) => uploadApi.delete(id),
  });

  return { upload, remove };
}
