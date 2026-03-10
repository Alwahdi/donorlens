import { toast } from 'sonner';

interface MutationToastOptions<T> {
  success: string | ((result: T) => string);
  error?: string;
  onSuccess?: (result: T) => void;
}

export async function mutationToast<T>(
  fn: () => Promise<T>,
  opts: MutationToastOptions<T>
): Promise<T | undefined> {
  try {
    const result = await fn();
    const msg = typeof opts.success === 'function' ? opts.success(result) : opts.success;
    toast.success(msg);
    opts.onSuccess?.(result);
    return result;
  } catch (err) {
    toast.error(err instanceof Error ? err.message : (opts.error ?? 'Something went wrong'));
    return undefined;
  }
}
