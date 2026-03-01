'use client';

import { useState, useCallback, useRef } from 'react';

export interface ConfirmDialogOptions {
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  severity?: 'info' | 'warning' | 'error';
}

interface ConfirmDialogState extends Required<Omit<ConfirmDialogOptions, 'severity'>> {
  isOpen: boolean;
  severity: 'info' | 'warning' | 'error';
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  severity: 'info' | 'warning' | 'error';
  onConfirm: () => void;
  onCancel: () => void;
}

interface UseConfirmDialogReturn {
  confirm: (options: ConfirmDialogOptions) => Promise<boolean>;
  dialogProps: ConfirmDialogProps;
}

/**
 * Hook to manage confirmation dialog state with promise-based API
 */
export function useConfirmDialog(): UseConfirmDialogReturn {
  const [state, setState] = useState<ConfirmDialogState>({
    isOpen: false,
    title: 'Confirm Action',
    message: 'Are you sure you want to proceed?',
    confirmLabel: 'Confirm',
    cancelLabel: 'Cancel',
    severity: 'info',
  });

  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((options: ConfirmDialogOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setState({
        isOpen: true,
        title: options.title ?? 'Confirm Action',
        message: options.message ?? 'Are you sure you want to proceed?',
        confirmLabel: options.confirmLabel ?? 'Confirm',
        cancelLabel: options.cancelLabel ?? 'Cancel',
        severity: options.severity ?? 'info',
      });
    });
  }, []);

  const handleConfirm = useCallback(() => {
    resolveRef.current?.(true);
    resolveRef.current = null;
    setState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const handleCancel = useCallback(() => {
    resolveRef.current?.(false);
    resolveRef.current = null;
    setState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const dialogProps: ConfirmDialogProps = {
    open: state.isOpen,
    title: state.title,
    message: state.message,
    confirmLabel: state.confirmLabel,
    cancelLabel: state.cancelLabel,
    severity: state.severity,
    onConfirm: handleConfirm,
    onCancel: handleCancel,
  };

  return {
    confirm,
    dialogProps,
  };
}
