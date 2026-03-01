'use client';

import { Box, Typography, Skeleton, Chip, Stack, Button, IconButton, Tooltip } from '@mui/material';
import { Edit as EditIcon, Delete as DeleteIcon } from '@mui/icons-material';
import type { ReactNode } from 'react';
import { Drawer, type DrawerProps } from './drawer';

export interface DetailField {
  label: string;
  value: ReactNode;
  fullWidth?: boolean;
}

export interface DetailDrawerProps extends Omit<DrawerProps, 'children'> {
  // Entity info
  entityType?: string;
  entityName?: string;
  status?: {
    label: string;
    color?: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
  };
  // Content
  fields?: DetailField[];
  sections?: {
    title: string;
    fields: DetailField[];
  }[];
  children?: ReactNode;
  // Actions
  onEdit?: () => void;
  onDelete?: () => void;
  editLabel?: string;
  deleteLabel?: string;
  // Loading
  loading?: boolean;
}

/**
 * Drawer specialized for displaying entity details
 */
export function DetailDrawer({
  open,
  onClose,
  entityType,
  entityName,
  title,
  subtitle,
  status,
  fields,
  sections,
  children,
  onEdit,
  onDelete,
  editLabel = 'Edit',
  deleteLabel = 'Delete',
  loading = false,
  headerExtra,
  ...props
}: DetailDrawerProps) {
  const drawerTitle = title ?? (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      {loading ? (
        <Skeleton width={150} />
      ) : (
        <>
          <Typography variant="h6" component="span">
            {entityName}
          </Typography>
          {status && (
            <Chip label={status.label} color={status.color} size="small" sx={{ fontWeight: 500 }} />
          )}
        </>
      )}
    </Box>
  );

  const drawerSubtitle = subtitle ?? entityType;

  const actionButtons = (
    <>
      {onEdit && (
        <Tooltip title={editLabel}>
          <IconButton onClick={onEdit} size="small">
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      {onDelete && (
        <Tooltip title={deleteLabel}>
          <IconButton onClick={onDelete} size="small" color="error">
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      {headerExtra}
    </>
  );

  const renderFields = (fieldsToRender: DetailField[]) => (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: 2,
      }}
    >
      {fieldsToRender.map((field, index) => (
        <Box
          key={index}
          sx={{
            gridColumn: field.fullWidth ? 'span 2' : 'span 1',
          }}
        >
          {loading ? (
            <>
              <Skeleton width={80} height={16} />
              <Skeleton width="60%" height={24} sx={{ mt: 0.5 }} />
            </>
          ) : (
            <>
              <Typography
                variant="caption"
                color="text.secondary"
                component="div"
                sx={{ fontWeight: 500, textTransform: 'uppercase', letterSpacing: 0.5 }}
              >
                {field.label}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {field.value ?? '-'}
              </Typography>
            </>
          )}
        </Box>
      ))}
    </Box>
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={drawerTitle}
      subtitle={drawerSubtitle}
      headerExtra={actionButtons}
      actions={
        onEdit || onDelete ? (
          <>
            {onDelete && (
              <Button
                variant="outlined"
                color="error"
                onClick={onDelete}
                startIcon={<DeleteIcon />}
              >
                {deleteLabel}
              </Button>
            )}
            {onEdit && (
              <Button variant="contained" onClick={onEdit} startIcon={<EditIcon />}>
                {editLabel}
              </Button>
            )}
          </>
        ) : undefined
      }
      {...props}
    >
      {/* Fields */}
      {fields && fields.length > 0 && <Box sx={{ mb: 3 }}>{renderFields(fields)}</Box>}

      {/* Sections */}
      {sections && sections.length > 0 && (
        <Stack spacing={3}>
          {sections.map((section, index) => (
            <Box key={index}>
              <Typography
                variant="subtitle2"
                fontWeight={600}
                sx={{ mb: 2, color: 'text.secondary' }}
              >
                {section.title}
              </Typography>
              {renderFields(section.fields)}
            </Box>
          ))}
        </Stack>
      )}

      {/* Custom content */}
      {children}
    </Drawer>
  );
}
