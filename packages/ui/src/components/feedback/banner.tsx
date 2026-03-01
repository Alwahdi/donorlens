'use client';

import {
  Box,
  Typography,
  Button,
  IconButton,
  Container,
  type SxProps,
  type Theme,
} from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';
import { useState, type ReactNode } from 'react';

export interface BannerProps {
  variant?: 'info' | 'warning' | 'error' | 'success' | 'primary';
  children: ReactNode;
  title?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  dismissible?: boolean;
  onDismiss?: () => void;
  fullWidth?: boolean;
  sx?: SxProps<Theme>;
}

const variantStyles = {
  info: {
    bgcolor: 'info.main',
    color: 'info.contrastText',
  },
  warning: {
    bgcolor: 'warning.main',
    color: 'warning.contrastText',
  },
  error: {
    bgcolor: 'error.main',
    color: 'error.contrastText',
  },
  success: {
    bgcolor: 'success.main',
    color: 'success.contrastText',
  },
  primary: {
    bgcolor: 'primary.main',
    color: 'primary.contrastText',
  },
};

/**
 * Full-width banner for important announcements
 */
export function Banner({
  variant = 'info',
  children,
  title,
  action,
  dismissible = true,
  onDismiss,
  fullWidth = true,
  sx,
}: BannerProps) {
  const [open, setOpen] = useState(true);

  if (!open) return null;

  const handleDismiss = () => {
    setOpen(false);
    onDismiss?.();
  };

  const styles = variantStyles[variant];

  const content = (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        py: 1.5,
        px: fullWidth ? 0 : 2,
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {title && (
          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 0.25 }}>
            {title}
          </Typography>
        )}
        <Typography variant="body2">{children}</Typography>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
        {action && (
          <Button
            size="small"
            variant="outlined"
            onClick={action.onClick}
            sx={{
              color: 'inherit',
              borderColor: 'currentColor',
              '&:hover': {
                borderColor: 'currentColor',
                bgcolor: 'rgba(255, 255, 255, 0.1)',
              },
            }}
          >
            {action.label}
          </Button>
        )}
        {dismissible && (
          <IconButton
            size="small"
            aria-label="Dismiss banner"
            onClick={handleDismiss}
            sx={{ color: 'inherit' }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </Box>
    </Box>
  );

  return (
    <Box
      role="banner"
      sx={{
        ...styles,
        ...sx,
      }}
    >
      {fullWidth ? <Container maxWidth="lg">{content}</Container> : content}
    </Box>
  );
}
