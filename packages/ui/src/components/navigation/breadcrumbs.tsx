'use client';

import {
  Breadcrumbs as MuiBreadcrumbs,
  Link,
  Typography,
  Box,
  type BreadcrumbsProps as MuiBreadcrumbsProps,
  type SxProps,
  type Theme,
} from '@mui/material';
import { NavigateNext as NavigateNextIcon, Home as HomeIcon } from '@mui/icons-material';
import type { ReactNode } from 'react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
  icon?: ReactNode;
  onClick?: () => void;
}

export interface BreadcrumbsProps extends Omit<MuiBreadcrumbsProps, 'children'> {
  items: BreadcrumbItem[];
  showHome?: boolean;
  homeHref?: string;
  onHomeClick?: () => void;
  LinkComponent?: React.ElementType;
  sx?: SxProps<Theme>;
}

/**
 * Breadcrumb navigation component
 */
export function Breadcrumbs({
  items,
  showHome = true,
  homeHref = '/',
  onHomeClick,
  LinkComponent = 'a',
  separator = <NavigateNextIcon fontSize="small" />,
  sx,
  ...props
}: BreadcrumbsProps) {
  const allItems: BreadcrumbItem[] = showHome
    ? [
        {
          label: 'Home',
          href: homeHref,
          icon: <HomeIcon fontSize="small" />,
          onClick: onHomeClick,
        },
        ...items,
      ]
    : items;

  return (
    <MuiBreadcrumbs
      separator={separator}
      aria-label="breadcrumb"
      sx={{
        '& .MuiBreadcrumbs-separator': {
          mx: 1,
          color: 'text.disabled',
        },
        ...sx,
      }}
      {...props}
    >
      {allItems.map((item, index) => {
        const isLast = index === allItems.length - 1;

        if (isLast) {
          return (
            <Box
              key={index}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
              }}
            >
              {item.icon}
              <Typography variant="body2" color="text.primary" fontWeight={500}>
                {item.label}
              </Typography>
            </Box>
          );
        }

        return (
          <Link
            key={index}
            component={item.href ? LinkComponent : 'button'}
            href={item.href}
            onClick={item.onClick}
            underline="hover"
            color="text.secondary"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              cursor: 'pointer',
              fontSize: '0.875rem',
              '&:hover': {
                color: 'primary.main',
              },
            }}
          >
            {item.icon}
            {item.label}
          </Link>
        );
      })}
    </MuiBreadcrumbs>
  );
}
