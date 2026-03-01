'use client';

import {
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Collapse,
  Box,
  Typography,
  Divider,
  Badge,
  Tooltip,
  type ListProps,
  type SxProps,
  type Theme,
} from '@mui/material';
import { ExpandLess, ExpandMore } from '@mui/icons-material';
import { useState, useCallback, type ReactNode } from 'react';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon?: ReactNode;
  href?: string;
  onClick?: () => void;
  badge?: number | string;
  badgeColor?: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
  disabled?: boolean;
  children?: SidebarNavItem[];
}

export interface SidebarNavSection {
  title?: string;
  items: SidebarNavItem[];
}

export interface SidebarNavProps extends Omit<ListProps, 'children'> {
  sections: SidebarNavSection[];
  activeId?: string;
  collapsed?: boolean;
  onItemClick?: (item: SidebarNavItem) => void;
  LinkComponent?: React.ElementType;
  sx?: SxProps<Theme>;
}

/**
 * Sidebar navigation component with sections and nested items
 */
export function SidebarNav({
  sections,
  activeId,
  collapsed = false,
  onItemClick,
  LinkComponent = 'a',
  sx,
  ...props
}: SidebarNavProps) {
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const toggleExpanded = useCallback((itemId: string) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  }, []);

  const renderItem = (item: SidebarNavItem, depth: number = 0) => {
    const hasChildren = item.children && item.children.length > 0;
    const isExpanded = expandedItems.has(item.id);
    const isActive = item.id === activeId;

    const handleClick = () => {
      if (hasChildren) {
        toggleExpanded(item.id);
      } else {
        onItemClick?.(item);
        item.onClick?.();
      }
    };

    const buttonContent = (
      <ListItemButton
        component={!hasChildren && item.href ? LinkComponent : 'div'}
        href={!hasChildren ? item.href : undefined}
        selected={isActive}
        disabled={item.disabled}
        onClick={handleClick}
        sx={{
          pl: collapsed ? 2 : 2 + depth * 2,
          borderRadius: 1,
          mx: 1,
          mb: 0.5,
          '&.Mui-selected': {
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            '&:hover': {
              bgcolor: 'primary.dark',
            },
            '& .MuiListItemIcon-root': {
              color: 'primary.contrastText',
            },
          },
        }}
      >
        {item.icon && (
          <ListItemIcon
            sx={{
              minWidth: collapsed ? 0 : 40,
              color: isActive ? 'inherit' : 'text.secondary',
            }}
          >
            {item.badge !== undefined ? (
              <Badge badgeContent={item.badge} color={item.badgeColor ?? 'primary'} max={99}>
                {item.icon}
              </Badge>
            ) : (
              item.icon
            )}
          </ListItemIcon>
        )}
        {!collapsed && (
          <>
            <ListItemText
              primary={item.label}
              primaryTypographyProps={{
                variant: 'body2',
                fontWeight: isActive ? 600 : 400,
              }}
            />
            {!item.icon && item.badge !== undefined && (
              <Badge badgeContent={item.badge} color={item.badgeColor ?? 'primary'} max={99} />
            )}
            {hasChildren && (isExpanded ? <ExpandLess /> : <ExpandMore />)}
          </>
        )}
      </ListItemButton>
    );

    return (
      <Box key={item.id}>
        {collapsed ? (
          <Tooltip title={item.label} placement="right" arrow>
            {buttonContent}
          </Tooltip>
        ) : (
          buttonContent
        )}
        {hasChildren && !collapsed && (
          <Collapse in={isExpanded} timeout="auto" unmountOnExit>
            <List component="div" disablePadding>
              {item.children!.map((child) => renderItem(child, depth + 1))}
            </List>
          </Collapse>
        )}
      </Box>
    );
  };

  return (
    <List component="nav" sx={{ py: 1, ...sx }} {...props}>
      {sections.map((section, index) => (
        <Box key={index}>
          {section.title && !collapsed && (
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{
                px: 3,
                py: 1,
                display: 'block',
                fontWeight: 600,
                letterSpacing: 1,
              }}
            >
              {section.title}
            </Typography>
          )}
          {section.items.map((item) => renderItem(item))}
          {index < sections.length - 1 && <Divider sx={{ my: 1 }} />}
        </Box>
      ))}
    </List>
  );
}
