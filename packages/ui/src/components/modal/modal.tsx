'use client';

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Typography,
  Box,
  type DialogProps,
  type SxProps,
  type Theme,
} from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';
import type { ReactNode } from 'react';

export interface ModalProps extends Omit<DialogProps, 'title'> {
  title?: ReactNode;
  subtitle?: string;
  onClose: () => void;
  actions?: ReactNode;
  showCloseButton?: boolean;
  contentSx?: SxProps<Theme>;
  disableContentPadding?: boolean;
}

/**
 * Base modal component with header, content, and actions areas
 */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  actions,
  showCloseButton = true,
  maxWidth = 'sm',
  fullWidth = true,
  contentSx,
  disableContentPadding = false,
  ...props
}: ModalProps) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth={maxWidth} fullWidth={fullWidth} {...props}>
      {(title || showCloseButton) && (
        <DialogTitle
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 2,
            pr: showCloseButton ? 6 : undefined,
          }}
        >
          <Box>
            {typeof title === 'string' ? (
              <Typography variant="h6" component="span">
                {title}
              </Typography>
            ) : (
              title
            )}
            {subtitle && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          {showCloseButton && (
            <IconButton
              aria-label="Close"
              onClick={onClose}
              sx={{
                position: 'absolute',
                right: 8,
                top: 8,
              }}
            >
              <CloseIcon />
            </IconButton>
          )}
        </DialogTitle>
      )}
      <DialogContent
        sx={{
          p: disableContentPadding ? 0 : undefined,
          ...contentSx,
        }}
      >
        {children}
      </DialogContent>
      {actions && <DialogActions>{actions}</DialogActions>}
    </Dialog>
  );
}
