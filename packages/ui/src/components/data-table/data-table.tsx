'use client';

import {
  DataGrid,
  type GridColDef,
  type DataGridProps,
  type GridPaginationModel,
  type GridRowSelectionModel,
  type GridRowClassNameParams,
  GridToolbarContainer,
  GridToolbarColumnsButton,
  GridToolbarFilterButton,
  GridToolbarExport,
} from '@mui/x-data-grid';
import {
  Box,
  Button,
  Typography,
  useMediaQuery,
  useTheme,
  Card,
  CardContent,
  Stack,
  Checkbox,
  IconButton,
  Divider,
  Skeleton,
} from '@mui/material';
import { Refresh as RefreshIcon } from '@mui/icons-material';
import { useState, useMemo, type ReactNode } from 'react';
import { EmptyState } from '../empty-state';

export interface BulkAction {
  label: string;
  icon?: ReactNode;
  onClick: (selectedIds: string[]) => void;
  color?: 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';
  disabled?: boolean;
}

export interface PaginationState {
  page: number;
  pageSize: number;
}

export interface DataTableProps<T extends { id: string | number }> extends Omit<
  DataGridProps,
  'columns' | 'rows' | 'pagination'
> {
  columns: GridColDef[];
  rows: T[];
  loading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  // Pagination
  paginationState?: PaginationState;
  onPaginationChange?: (pagination: PaginationState) => void;
  totalRows?: number;
  // Selection
  selectable?: boolean;
  selectedRows?: string[];
  onSelectionChange?: (ids: string[]) => void;
  bulkActions?: BulkAction[];
  // Empty state
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: { label: string; onClick: () => void };
  // Export
  exportable?: boolean;
  exportFilename?: string;
  // Toolbar
  showToolbar?: boolean;
  showColumnToggle?: boolean;
  showFilters?: boolean;
  toolbarExtra?: ReactNode;
  // Mobile
  mobileCardRender?: (row: T) => ReactNode;
  mobileBreakpoint?: 'xs' | 'sm' | 'md';
  // Height
  height?: number | string;
}

/**
 * Enhanced DataTable component with DonorLens defaults
 * Features: loading skeleton, empty state, server-side pagination,
 * column visibility, row selection with bulk actions, CSV export, responsive mobile cards
 */
export function DataTable<T extends { id: string | number }>({
  columns,
  rows,
  loading = false,
  error,
  onRetry,
  // Pagination
  paginationState,
  onPaginationChange,
  totalRows,
  // Selection
  selectable = false,
  selectedRows,
  onSelectionChange,
  bulkActions = [],
  // Empty state
  emptyTitle = 'No data found',
  emptyDescription,
  emptyAction,
  // Export
  exportable = false,
  exportFilename = 'export',
  // Toolbar
  showToolbar = true,
  showColumnToggle = true,
  showFilters = true,
  toolbarExtra,
  // Mobile
  mobileCardRender,
  mobileBreakpoint = 'sm',
  // Height
  height = 'auto',
  ...props
}: DataTableProps<T>) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down(mobileBreakpoint));
  const [mobileSelectedIds, setMobileSelectedIds] = useState<Set<string>>(new Set());

  // Handle pagination model
  const paginationModel: GridPaginationModel = useMemo(
    () => ({
      page: paginationState?.page ?? 0,
      pageSize: paginationState?.pageSize ?? 10,
    }),
    [paginationState]
  );

  const handlePaginationChange = (model: GridPaginationModel) => {
    onPaginationChange?.({
      page: model.page,
      pageSize: model.pageSize,
    });
  };

  // Handle row selection
  const handleSelectionChange = (selectionModel: GridRowSelectionModel) => {
    const ids = selectionModel.map(String);
    onSelectionChange?.(ids);
  };

  // Mobile selection handlers
  const handleMobileSelect = (id: string, checked: boolean) => {
    const newSelected = new Set(mobileSelectedIds);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setMobileSelectedIds(newSelected);
    onSelectionChange?.(Array.from(newSelected));
  };

  const handleMobileSelectAll = (checked: boolean) => {
    if (checked) {
      const allIds = new Set(rows.map((row) => String(row.id)));
      setMobileSelectedIds(allIds);
      onSelectionChange?.(Array.from(allIds));
    } else {
      setMobileSelectedIds(new Set());
      onSelectionChange?.([]);
    }
  };

  // Custom toolbar
  const CustomToolbar = () => {
    const selectedCount = selectedRows?.length ?? mobileSelectedIds.size;

    return (
      <GridToolbarContainer sx={{ p: 1.5, gap: 1, flexWrap: 'wrap' }}>
        {selectedCount > 0 && bulkActions.length > 0 ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1 }}>
            <Typography variant="body2" color="primary" fontWeight={500}>
              {selectedCount} selected
            </Typography>
            <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
            {bulkActions.map((action, index) => (
              <Button
                key={index}
                size="small"
                color={action.color ?? 'primary'}
                startIcon={action.icon}
                onClick={() => action.onClick(selectedRows ?? Array.from(mobileSelectedIds))}
                disabled={action.disabled}
              >
                {action.label}
              </Button>
            ))}
          </Box>
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1 }}>
            {showColumnToggle && <GridToolbarColumnsButton />}
            {showFilters && <GridToolbarFilterButton />}
            {exportable && (
              <GridToolbarExport
                csvOptions={{
                  fileName: exportFilename,
                }}
                printOptions={{ disableToolbarButton: true }}
              />
            )}
            {toolbarExtra}
          </Box>
        )}
        {onRetry && (
          <IconButton size="small" onClick={onRetry} title="Refresh">
            <RefreshIcon fontSize="small" />
          </IconButton>
        )}
      </GridToolbarContainer>
    );
  };

  // Error state
  if (error) {
    return (
      <Box sx={{ py: 4 }}>
        <EmptyState
          title="Error loading data"
          description={error.message || 'An unexpected error occurred'}
          action={onRetry ? { label: 'Retry', onClick: onRetry } : undefined}
        />
      </Box>
    );
  }

  // Mobile card view
  if (isMobile && mobileCardRender) {
    const selectedCount = mobileSelectedIds.size;
    const allSelected = rows.length > 0 && selectedCount === rows.length;
    const someSelected = selectedCount > 0 && selectedCount < rows.length;

    return (
      <Box>
        {/* Mobile toolbar */}
        {showToolbar && (
          <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            {selectable && (
              <Checkbox
                checked={allSelected}
                indeterminate={someSelected}
                onChange={(e) => handleMobileSelectAll(e.target.checked)}
                size="small"
              />
            )}
            {selectedCount > 0 && bulkActions.length > 0 && (
              <>
                <Typography variant="body2" color="primary" fontWeight={500}>
                  {selectedCount} selected
                </Typography>
                {bulkActions.map((action, index) => (
                  <Button
                    key={index}
                    size="small"
                    color={action.color ?? 'primary'}
                    startIcon={action.icon}
                    onClick={() => action.onClick(Array.from(mobileSelectedIds))}
                    disabled={action.disabled}
                  >
                    {action.label}
                  </Button>
                ))}
              </>
            )}
            {onRetry && (
              <IconButton size="small" onClick={onRetry} sx={{ ml: 'auto' }}>
                <RefreshIcon fontSize="small" />
              </IconButton>
            )}
          </Box>
        )}

        {/* Loading skeleton */}
        {loading && (
          <Stack spacing={2}>
            {Array.from({ length: paginationState?.pageSize ?? 5 }).map((_, i) => (
              <Card key={i} variant="outlined">
                <CardContent>
                  <Skeleton variant="text" width="60%" height={24} />
                  <Skeleton variant="text" width="40%" height={20} />
                  <Skeleton variant="text" width="80%" height={20} />
                </CardContent>
              </Card>
            ))}
          </Stack>
        )}

        {/* Empty state */}
        {!loading && rows.length === 0 && (
          <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
        )}

        {/* Cards */}
        {!loading && rows.length > 0 && (
          <Stack spacing={2}>
            {rows.map((row) => (
              <MobileCard
                key={row.id}
                row={row}
                selectable={selectable}
                selected={mobileSelectedIds.has(String(row.id))}
                onSelect={(checked) => handleMobileSelect(String(row.id), checked)}
                render={mobileCardRender}
              />
            ))}
          </Stack>
        )}
      </Box>
    );
  }

  // Desktop DataGrid view
  return (
    <Box sx={{ width: '100%', height }}>
      <DataGrid
        columns={columns}
        rows={rows}
        loading={loading}
        paginationModel={paginationModel}
        onPaginationModelChange={handlePaginationChange}
        rowCount={totalRows ?? rows.length}
        paginationMode={totalRows !== undefined ? 'server' : 'client'}
        pageSizeOptions={[10, 20, 50]}
        checkboxSelection={selectable}
        rowSelectionModel={selectedRows}
        onRowSelectionModelChange={handleSelectionChange}
        disableRowSelectionOnClick
        autoHeight={height === 'auto'}
        getRowClassName={(params: GridRowClassNameParams) =>
          params.indexRelativeToCurrentPage % 2 === 0 ? 'even' : 'odd'
        }
        slots={{
          toolbar: showToolbar ? CustomToolbar : undefined,
          noRowsOverlay: () => (
            <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
          ),
        }}
        sx={{
          border: 'none',
          '& .MuiDataGrid-cell': {
            borderBottom: '1px solid',
            borderColor: 'divider',
          },
          '& .MuiDataGrid-columnHeaders': {
            bgcolor: 'background.paper',
            borderBottom: '1px solid',
            borderColor: 'divider',
          },
          '& .MuiDataGrid-row.even': {
            bgcolor: 'action.hover',
          },
          '& .MuiDataGrid-row:hover': {
            bgcolor: 'action.selected',
          },
          '& .MuiDataGrid-overlayWrapper': {
            minHeight: 200,
          },
        }}
        slotProps={{
          filterPanel: {
            filterFormProps: {
              logicOperatorInputProps: {
                variant: 'outlined',
                size: 'small',
              },
              columnInputProps: {
                variant: 'outlined',
                size: 'small',
                sx: { mt: 'auto' },
              },
              operatorInputProps: {
                variant: 'outlined',
                size: 'small',
                sx: { mt: 'auto' },
              },
              valueInputProps: {
                InputComponentProps: {
                  variant: 'outlined',
                  size: 'small',
                },
              },
            },
          },
        }}
        {...props}
      />
    </Box>
  );
}

// Mobile card wrapper component
interface MobileCardProps<T> {
  row: T;
  selectable: boolean;
  selected: boolean;
  onSelect: (checked: boolean) => void;
  render: (row: T) => ReactNode;
}

function MobileCard<T>({ row, selectable, selected, onSelect, render }: MobileCardProps<T>) {
  return (
    <Card
      variant="outlined"
      sx={{
        position: 'relative',
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: selected ? 'action.selected' : 'background.paper',
      }}
    >
      {selectable && (
        <Checkbox
          checked={selected}
          onChange={(e) => onSelect(e.target.checked)}
          size="small"
          sx={{ position: 'absolute', top: 8, left: 8 }}
        />
      )}
      <CardContent sx={{ pl: selectable ? 6 : 2 }}>{render(row)}</CardContent>
    </Card>
  );
}
