'use client';

import { Box, Typography, Button } from '@mui/material';
import { Inbox as InboxIcon, type SvgIconComponent } from '@mui/icons-material';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: SvgIconComponent;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  children?: ReactNode;
}

/**
 * Empty state component for when there's no data to display
 */
export function EmptyState({
  icon: Icon = InboxIcon,
  title,
  description,
  action,
  children,
}: EmptyStateProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        py: 8,
        px: 4,
      }}
    >
      <Icon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
      <Typography variant="h6" gutterBottom>
        {title}
      </Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: 400 }}>
          {description}
        </Typography>
      )}
      {action && (
        <Button variant="contained" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
      {children}
    </Box>
  );
}
