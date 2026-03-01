'use client';

import { Box, IconButton, Paper, Typography, type SxProps, type Theme } from '@mui/material';
import {
  Close as CloseIcon,
  VolunteerActivism as DonationIcon,
  Campaign as CampaignIcon,
  Person as ContactIcon,
  Info as InfoIcon,
  Warning as WarningIcon,
  Error as ErrorIcon,
  CheckCircle as SuccessIcon,
} from '@mui/icons-material';
import { formatDistanceToNow } from 'date-fns';
import type { ReactNode } from 'react';
import type { NotificationType, Notification } from './notification-center';

// =============================================================================
// Types
// =============================================================================

export interface NotificationItemProps {
  notification: Notification;
  onClick?: (notification: Notification) => void;
  onDismiss?: (id: string) => void;
  compact?: boolean;
  sx?: SxProps<Theme>;
}

// =============================================================================
// Helpers
// =============================================================================

const typeConfig: Record<NotificationType, { icon: ReactNode; color: string }> = {
  donation: { icon: <DonationIcon />, color: 'success.main' },
  campaign: { icon: <CampaignIcon />, color: 'primary.main' },
  contact: { icon: <ContactIcon />, color: 'info.main' },
  info: { icon: <InfoIcon />, color: 'info.main' },
  warning: { icon: <WarningIcon />, color: 'warning.main' },
  error: { icon: <ErrorIcon />, color: 'error.main' },
  success: { icon: <SuccessIcon />, color: 'success.main' },
};

// =============================================================================
// Component
// =============================================================================

/**
 * Individual notification item for display in lists or toasts
 */
export function NotificationItem({
  notification,
  onClick,
  onDismiss,
  compact = false,
  sx,
}: NotificationItemProps) {
  const config = typeConfig[notification.type] || typeConfig.info;

  const handleClick = () => {
    onClick?.(notification);
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDismiss?.(notification.id);
  };

  const timeAgo = formatDistanceToNow(new Date(notification.createdAt), {
    addSuffix: true,
  });

  return (
    <Paper
      variant="outlined"
      onClick={handleClick}
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: compact ? 1.5 : 2,
        p: compact ? 1.5 : 2,
        cursor: onClick ? 'pointer' : 'default',
        bgcolor: notification.read ? 'background.paper' : 'action.hover',
        transition: 'background-color 0.2s',
        '&:hover': onClick
          ? {
              bgcolor: 'action.selected',
            }
          : undefined,
        ...sx,
      }}
    >
      {/* Icon */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: compact ? 32 : 40,
          height: compact ? 32 : 40,
          borderRadius: '50%',
          bgcolor: `${config.color}15`,
          color: config.color,
          flexShrink: 0,
          '& .MuiSvgIcon-root': {
            fontSize: compact ? 18 : 22,
          },
        }}
      >
        {config.icon}
      </Box>

      {/* Content */}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          <Typography
            variant={compact ? 'body2' : 'subtitle2'}
            fontWeight={notification.read ? 400 : 600}
            sx={{ flex: 1 }}
          >
            {notification.title}
          </Typography>
          {!notification.read && (
            <Box
              sx={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                bgcolor: 'primary.main',
                flexShrink: 0,
                mt: 0.75,
              }}
            />
          )}
        </Box>

        {notification.message && (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              mt: 0.5,
              ...(compact && {
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }),
            }}
          >
            {notification.message}
          </Typography>
        )}

        <Typography variant="caption" color="text.disabled" sx={{ mt: 0.5, display: 'block' }}>
          {timeAgo}
        </Typography>
      </Box>

      {/* Dismiss button */}
      {onDismiss && (
        <IconButton
          size="small"
          onClick={handleDismiss}
          sx={{ ml: 1, mt: -0.5, mr: -0.5 }}
          aria-label="Dismiss notification"
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      )}
    </Paper>
  );
}
