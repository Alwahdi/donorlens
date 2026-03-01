'use client';

import { useState, useCallback, useMemo, type ReactNode } from 'react';
import {
  Badge,
  Box,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Popover,
  Skeleton,
  Typography,
  Button,
  Tooltip,
  type SxProps,
  type Theme,
} from '@mui/material';
import {
  Notifications as NotificationsIcon,
  NotificationsNone as NotificationsNoneIcon,
  Circle as CircleIcon,
  CheckCircle as CheckCircleIcon,
  VolunteerActivism as DonationIcon,
  Campaign as CampaignIcon,
  Person as ContactIcon,
  Info as InfoIcon,
  Warning as WarningIcon,
  Error as ErrorIcon,
  DoneAll as DoneAllIcon,
} from '@mui/icons-material';
import { formatDistanceToNow } from 'date-fns';

// =============================================================================
// Types
// =============================================================================

export type NotificationType =
  | 'donation'
  | 'campaign'
  | 'contact'
  | 'info'
  | 'warning'
  | 'error'
  | 'success';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message?: string;
  read: boolean;
  createdAt: string | Date;
  link?: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationCenterProps {
  /** Array of notifications to display */
  notifications: Notification[];
  /** Whether notifications are loading */
  loading?: boolean;
  /** Unread count (uses notifications.filter if not provided) */
  unreadCount?: number;
  /** Callback when a notification is clicked */
  onNotificationClick?: (notification: Notification) => void;
  /** Callback to mark a notification as read */
  onMarkAsRead?: (id: string) => void;
  /** Callback to mark all notifications as read */
  onMarkAllAsRead?: () => void;
  /** Callback when "View All" is clicked */
  onViewAll?: () => void;
  /** Maximum notifications to show in dropdown */
  maxVisible?: number;
  /** Custom icon for the button */
  icon?: ReactNode;
  /** Button tooltip text */
  tooltipText?: string;
  sx?: SxProps<Theme>;
}

// =============================================================================
// Helpers
// =============================================================================

const typeIcons: Record<NotificationType, ReactNode> = {
  donation: <DonationIcon color="success" fontSize="small" />,
  campaign: <CampaignIcon color="primary" fontSize="small" />,
  contact: <ContactIcon color="info" fontSize="small" />,
  info: <InfoIcon color="info" fontSize="small" />,
  warning: <WarningIcon color="warning" fontSize="small" />,
  error: <ErrorIcon color="error" fontSize="small" />,
  success: <CheckCircleIcon color="success" fontSize="small" />,
};

function formatTime(date: string | Date): string {
  try {
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  } catch {
    return '';
  }
}

// =============================================================================
// Component
// =============================================================================

/**
 * Notification center with bell icon and dropdown list.
 * Integrates with WebSocket for real-time updates.
 */
export function NotificationCenter({
  notifications,
  loading = false,
  unreadCount: providedUnreadCount,
  onNotificationClick,
  onMarkAsRead,
  onMarkAllAsRead,
  onViewAll,
  maxVisible = 5,
  icon,
  tooltipText = 'Notifications',
  sx,
}: NotificationCenterProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);

  const unreadCount = useMemo(
    () => providedUnreadCount ?? notifications.filter((n) => !n.read).length,
    [providedUnreadCount, notifications]
  );

  const visibleNotifications = useMemo(
    () => notifications.slice(0, maxVisible),
    [notifications, maxVisible]
  );

  const handleOpen = useCallback((event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  }, []);

  const handleClose = useCallback(() => {
    setAnchorEl(null);
  }, []);

  const handleNotificationClick = useCallback(
    (notification: Notification) => {
      if (!notification.read && onMarkAsRead) {
        onMarkAsRead(notification.id);
      }
      onNotificationClick?.(notification);
      handleClose();
    },
    [onNotificationClick, onMarkAsRead, handleClose]
  );

  const handleMarkAllRead = useCallback(() => {
    onMarkAllAsRead?.();
  }, [onMarkAllAsRead]);

  const handleViewAll = useCallback(() => {
    onViewAll?.();
    handleClose();
  }, [onViewAll, handleClose]);

  return (
    <Box sx={sx}>
      <Tooltip title={tooltipText}>
        <IconButton
          onClick={handleOpen}
          aria-label={`${unreadCount} unread notifications`}
          aria-haspopup="true"
          aria-expanded={open}
        >
          <Badge badgeContent={unreadCount} color="error" max={99}>
            {icon ?? (unreadCount > 0 ? <NotificationsIcon /> : <NotificationsNoneIcon />)}
          </Badge>
        </IconButton>
      </Tooltip>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: { width: 360, maxHeight: 480 },
          },
        }}
      >
        {/* Header */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 2,
            py: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Typography variant="subtitle1" fontWeight={600}>
            Notifications
          </Typography>
          {unreadCount > 0 && onMarkAllAsRead && (
            <Button
              size="small"
              startIcon={<DoneAllIcon fontSize="small" />}
              onClick={handleMarkAllRead}
            >
              Mark all read
            </Button>
          )}
        </Box>

        {/* Loading state */}
        {loading && (
          <List disablePadding>
            {Array.from({ length: 3 }).map((_, i) => (
              <ListItem key={i} divider>
                <ListItemIcon>
                  <Skeleton variant="circular" width={24} height={24} />
                </ListItemIcon>
                <ListItemText
                  primary={<Skeleton width="60%" />}
                  secondary={<Skeleton width="40%" />}
                />
              </ListItem>
            ))}
          </List>
        )}

        {/* Empty state */}
        {!loading && notifications.length === 0 && (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <NotificationsNoneIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
            <Typography variant="body2" color="text.secondary">
              No notifications
            </Typography>
          </Box>
        )}

        {/* Notification list */}
        {!loading && notifications.length > 0 && (
          <List disablePadding sx={{ maxHeight: 340, overflow: 'auto' }}>
            {visibleNotifications.map((notification, index) => (
              <ListItemButton
                key={notification.id}
                onClick={() => handleNotificationClick(notification)}
                sx={{
                  bgcolor: notification.read ? 'transparent' : 'action.hover',
                  borderBottom: index < visibleNotifications.length - 1 ? '1px solid' : 'none',
                  borderColor: 'divider',
                }}
              >
                <ListItemIcon sx={{ minWidth: 40 }}>
                  {typeIcons[notification.type] || typeIcons.info}
                </ListItemIcon>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography
                        variant="body2"
                        fontWeight={notification.read ? 400 : 600}
                        noWrap
                        sx={{ flex: 1 }}
                      >
                        {notification.title}
                      </Typography>
                      {!notification.read && (
                        <CircleIcon sx={{ fontSize: 8, color: 'primary.main' }} />
                      )}
                    </Box>
                  }
                  secondary={
                    <Box component="span">
                      {notification.message && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          component="span"
                          sx={{
                            display: 'block',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {notification.message}
                        </Typography>
                      )}
                      <Typography variant="caption" color="text.disabled" component="span">
                        {formatTime(notification.createdAt)}
                      </Typography>
                    </Box>
                  }
                />
              </ListItemButton>
            ))}
          </List>
        )}

        {/* Footer */}
        {!loading && onViewAll && notifications.length > 0 && (
          <>
            <Divider />
            <Box sx={{ p: 1, textAlign: 'center' }}>
              <Button size="small" onClick={handleViewAll}>
                View all notifications
              </Button>
            </Box>
          </>
        )}
      </Popover>
    </Box>
  );
}
