'use client';

import { Box, Button, CircularProgress, type SxProps, type Theme } from '@mui/material';
import type { ReactNode } from 'react';

export interface FormActionsProps {
  submitLabel?: string;
  cancelLabel?: string;
  onCancel?: () => void;
  loading?: boolean;
  disabled?: boolean;
  submitDisabled?: boolean;
  children?: ReactNode;
  align?: 'left' | 'right' | 'center' | 'between';
  sx?: SxProps<Theme>;
}

/**
 * Form action buttons (submit/cancel) with loading state
 */
export function FormActions({
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  onCancel,
  loading = false,
  disabled = false,
  submitDisabled = false,
  children,
  align = 'right',
  sx,
}: FormActionsProps) {
  const justifyContent = {
    left: 'flex-start',
    right: 'flex-end',
    center: 'center',
    between: 'space-between',
  }[align];

  return (
    <Box
      sx={{
        display: 'flex',
        gap: 2,
        justifyContent,
        alignItems: 'center',
        pt: 3,
        mt: 3,
        borderTop: '1px solid',
        borderColor: 'divider',
        ...sx,
      }}
    >
      {children}
      {!children && (
        <>
          {onCancel && (
            <Button
              type="button"
              variant="outlined"
              onClick={onCancel}
              disabled={disabled || loading}
            >
              {cancelLabel}
            </Button>
          )}
          <Button
            type="submit"
            variant="contained"
            disabled={disabled || submitDisabled || loading}
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : undefined}
          >
            {loading ? 'Saving...' : submitLabel}
          </Button>
        </>
      )}
    </Box>
  );
}
