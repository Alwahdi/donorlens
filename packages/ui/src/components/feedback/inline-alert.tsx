'use client';

import {
  Alert,
  AlertTitle,
  IconButton,
  Collapse,
  type AlertProps,
  type SxProps,
  type Theme,
} from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';
import { useState, type ReactNode } from 'react';

export interface InlineAlertProps extends Omit<AlertProps, 'onClose'> {
  title?: string;
  dismissible?: boolean;
  onDismiss?: () => void;
  action?: ReactNode;
  sx?: SxProps<Theme>;
}

/**
 * Inline alert component for contextual messages
 */
export function InlineAlert({
  title,
  children,
  severity = 'info',
  variant = 'standard',
  dismissible = false,
  onDismiss,
  action,
  sx,
  ...props
}: InlineAlertProps) {
  const [open, setOpen] = useState(true);

  const handleDismiss = () => {
    setOpen(false);
    onDismiss?.();
  };

  const closeButton = dismissible ? (
    <IconButton aria-label="Dismiss" color="inherit" size="small" onClick={handleDismiss}>
      <CloseIcon fontSize="inherit" />
    </IconButton>
  ) : undefined;

  return (
    <Collapse in={open}>
      <Alert
        severity={severity}
        variant={variant}
        action={action ?? closeButton}
        sx={{
          alignItems: title ? 'flex-start' : 'center',
          ...sx,
        }}
        {...props}
      >
        {title && <AlertTitle sx={{ fontWeight: 600 }}>{title}</AlertTitle>}
        {children}
      </Alert>
    </Collapse>
  );
}
