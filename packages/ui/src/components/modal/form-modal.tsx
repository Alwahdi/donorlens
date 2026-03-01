'use client';

import { Button, CircularProgress } from '@mui/material';
import type { FormEvent, ReactNode } from 'react';
import { Modal, type ModalProps } from './modal';

export interface FormModalProps extends Omit<ModalProps, 'actions'> {
  onSubmit: (e: FormEvent) => void | Promise<void>;
  submitLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  submitDisabled?: boolean;
  actions?: ReactNode;
}

/**
 * Modal with built-in form handling and submit/cancel actions
 */
export function FormModal({
  open,
  onClose,
  onSubmit,
  title,
  subtitle,
  children,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  loading = false,
  submitDisabled = false,
  actions,
  ...props
}: FormModalProps) {
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSubmit(e);
  };

  const defaultActions = (
    <>
      <Button onClick={onClose} disabled={loading}>
        {cancelLabel}
      </Button>
      <Button
        type="submit"
        variant="contained"
        disabled={submitDisabled || loading}
        startIcon={loading ? <CircularProgress size={20} color="inherit" /> : undefined}
      >
        {loading ? 'Saving...' : submitLabel}
      </Button>
    </>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      actions={actions ?? defaultActions}
      PaperProps={{
        component: 'form',
        onSubmit: handleSubmit,
      }}
      {...props}
    >
      {children}
    </Modal>
  );
}
