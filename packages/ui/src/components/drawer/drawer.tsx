'use client';

import {
  Drawer as MuiDrawer,
  Box,
  Typography,
  IconButton,
  Divider,
  type DrawerProps as MuiDrawerProps,
  type SxProps,
  type Theme,
} from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';
import type { ReactNode } from 'react';

export interface DrawerProps extends Omit<MuiDrawerProps, 'title'> {
  title?: ReactNode;
  subtitle?: string;
  onClose: () => void;
  width?: number | string;
  showCloseButton?: boolean;
  actions?: ReactNode;
  headerExtra?: ReactNode;
  contentSx?: SxProps<Theme>;
  disablePadding?: boolean;
}

/**
 * Slide-out drawer component with header, content, and footer areas
 */
export function Drawer({
  open,
  onClose,
  anchor = 'right',
  title,
  subtitle,
  children,
  width = 400,
  showCloseButton = true,
  actions,
  headerExtra,
  contentSx,
  disablePadding = false,
  ...props
}: DrawerProps) {
  return (
    <MuiDrawer
      open={open}
      onClose={onClose}
      anchor={anchor}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: width },
          maxWidth: '100%',
        },
      }}
      {...props}
    >
      {/* Header */}
      {(title || showCloseButton || headerExtra) && (
        <>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 2,
              p: 2,
              pb: subtitle ? 1.5 : 2,
            }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              {typeof title === 'string' ? (
                <Typography variant="h6" component="h2" noWrap>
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
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {headerExtra}
              {showCloseButton && (
                <IconButton aria-label="Close drawer" onClick={onClose} edge="end">
                  <CloseIcon />
                </IconButton>
              )}
            </Box>
          </Box>
          <Divider />
        </>
      )}

      {/* Content */}
      <Box
        sx={{
          flex: 1,
          overflow: 'auto',
          p: disablePadding ? 0 : 2,
          ...contentSx,
        }}
      >
        {children}
      </Box>

      {/* Footer Actions */}
      {actions && (
        <>
          <Divider />
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              justifyContent: 'flex-end',
              p: 2,
            }}
          >
            {actions}
          </Box>
        </>
      )}
    </MuiDrawer>
  );
}
