'use client';

import { Box, Typography, Divider, type SxProps, type Theme } from '@mui/material';
import type { ReactNode } from 'react';

export interface FormSectionProps {
  title?: string;
  description?: string;
  children: ReactNode;
  divider?: boolean;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * Form section wrapper with optional title, description, and divider
 */
export function FormSection({
  title,
  description,
  children,
  divider = false,
  sx,
}: FormSectionProps) {
  return (
    <Box sx={{ mb: 3, ...sx }}>
      {(title || description) && (
        <Box sx={{ mb: 2 }}>
          {title && (
            <Typography variant="h6" component="h2" fontWeight={600}>
              {title}
            </Typography>
          )}
          {description && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {description}
            </Typography>
          )}
        </Box>
      )}
      {children}
      {divider && <Divider sx={{ mt: 3 }} />}
    </Box>
  );
}
