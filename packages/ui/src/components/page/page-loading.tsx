'use client';

import {
  Box,
  Skeleton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Card,
  CardContent,
  Stack,
  Grid2 as Grid,
  type SxProps,
  type Theme,
} from '@mui/material';

export type PageLoadingVariant = 'table' | 'cards' | 'form' | 'detail' | 'dashboard' | 'custom';

export interface PageLoadingProps {
  variant?: PageLoadingVariant;
  // Table options
  tableColumns?: number;
  tableRows?: number;
  showTableToolbar?: boolean;
  showTablePagination?: boolean;
  // Cards options
  cardCount?: number;
  cardColumns?: number;
  // Form options
  formFields?: number;
  formSections?: number;
  // Custom content
  children?: React.ReactNode;
  sx?: SxProps<Theme>;
}

/**
 * Header skeleton that matches PageHeader component
 */
function HeaderSkeleton() {
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        mb: 3,
        gap: 2,
        flexWrap: 'wrap',
      }}
    >
      <Box>
        <Skeleton variant="text" width={200} height={36} />
        <Skeleton variant="text" width={300} height={20} sx={{ mt: 0.5 }} />
      </Box>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Skeleton variant="rounded" width={100} height={36} />
        <Skeleton variant="rounded" width={120} height={36} />
      </Box>
    </Box>
  );
}

/**
 * Table skeleton for list pages
 */
function TableSkeleton({
  columns = 5,
  rows = 10,
  showToolbar = true,
  showPagination = true,
}: {
  columns?: number;
  rows?: number;
  showToolbar?: boolean;
  showPagination?: boolean;
}) {
  return (
    <Box>
      {showToolbar && (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            mb: 2,
            gap: 2,
          }}
        >
          <Skeleton variant="rounded" width={280} height={40} />
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Skeleton variant="rounded" width={100} height={40} />
            <Skeleton variant="rounded" width={100} height={40} />
          </Box>
        </Box>
      )}

      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        <Table>
          <TableHead>
            <TableRow sx={{ bgcolor: 'action.hover' }}>
              {Array.from({ length: columns }).map((_, i) => (
                <TableCell key={i}>
                  <Skeleton variant="text" width="70%" height={24} />
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {Array.from({ length: rows }).map((_, rowIndex) => (
              <TableRow key={rowIndex}>
                {Array.from({ length: columns }).map((_, colIndex) => (
                  <TableCell key={colIndex}>
                    <Skeleton variant="text" width={colIndex === 0 ? '80%' : '60%'} height={20} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      {showPagination && (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            mt: 2,
            gap: 2,
          }}
        >
          <Skeleton variant="text" width={120} height={24} />
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} variant="rounded" width={32} height={32} />
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}

/**
 * Card grid skeleton for card-based layouts
 */
function CardsSkeleton({ count = 6, columns = 3 }: { count?: number; columns?: number }) {
  return (
    <Grid container spacing={3}>
      {Array.from({ length: count }).map((_, i) => (
        <Grid key={i} size={{ xs: 12, sm: 6, md: 12 / columns }}>
          <Card variant="outlined">
            <CardContent>
              <Skeleton variant="text" width="60%" height={28} />
              <Skeleton variant="text" width="40%" height={20} sx={{ mt: 1 }} />
              <Skeleton variant="text" width="80%" height={20} sx={{ mt: 2 }} />
              <Skeleton variant="text" width="70%" height={20} />
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}

/**
 * Form skeleton for form pages
 */
function FormSkeleton({ fields = 6, sections = 2 }: { fields?: number; sections?: number }) {
  const fieldsPerSection = Math.ceil(fields / sections);

  return (
    <Stack spacing={4}>
      {Array.from({ length: sections }).map((_, sectionIndex) => (
        <Box key={sectionIndex}>
          {/* Section header */}
          <Box sx={{ mb: 2 }}>
            <Skeleton variant="text" width={150} height={28} />
            <Skeleton variant="text" width={250} height={18} sx={{ mt: 0.5 }} />
          </Box>

          {/* Form fields */}
          <Grid container spacing={2}>
            {Array.from({ length: fieldsPerSection }).map((_, fieldIndex) => (
              <Grid key={fieldIndex} size={{ xs: 12, sm: 6 }}>
                <Box>
                  <Skeleton variant="text" width={80} height={18} sx={{ mb: 0.5 }} />
                  <Skeleton variant="rounded" width="100%" height={40} />
                </Box>
              </Grid>
            ))}
          </Grid>

          {sectionIndex < sections - 1 && (
            <Skeleton variant="rectangular" width="100%" height={1} sx={{ mt: 3 }} />
          )}
        </Box>
      ))}

      {/* Form actions */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 2,
          pt: 2,
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Skeleton variant="rounded" width={100} height={40} />
        <Skeleton variant="rounded" width={100} height={40} />
      </Box>
    </Stack>
  );
}

/**
 * Detail page skeleton
 */
function DetailSkeleton() {
  return (
    <Box>
      {/* Detail header */}
      <Box sx={{ display: 'flex', gap: 3, mb: 4 }}>
        <Skeleton variant="circular" width={80} height={80} />
        <Box sx={{ flex: 1 }}>
          <Skeleton variant="text" width={200} height={32} />
          <Skeleton variant="text" width={150} height={20} sx={{ mt: 0.5 }} />
          <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
            <Skeleton variant="rounded" width={60} height={24} />
            <Skeleton variant="rounded" width={80} height={24} />
          </Box>
        </Box>
      </Box>

      {/* Detail sections */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Skeleton variant="text" width={120} height={24} sx={{ mb: 2 }} />
            <Grid container spacing={2}>
              {Array.from({ length: 6 }).map((_, i) => (
                <Grid key={i} size={{ xs: 6 }}>
                  <Skeleton variant="text" width={60} height={16} />
                  <Skeleton variant="text" width="80%" height={20} sx={{ mt: 0.5 }} />
                </Grid>
              ))}
            </Grid>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Skeleton variant="text" width={100} height={24} sx={{ mb: 2 }} />
            <Stack spacing={2}>
              {Array.from({ length: 4 }).map((_, i) => (
                <Box key={i}>
                  <Skeleton variant="text" width={60} height={16} />
                  <Skeleton variant="text" width="70%" height={20} sx={{ mt: 0.5 }} />
                </Box>
              ))}
            </Stack>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}

/**
 * Dashboard skeleton with stat cards and charts
 */
function DashboardSkeleton() {
  return (
    <Box>
      {/* Stat cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Grid key={i} size={{ xs: 12, sm: 6, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 2.5 }}>
              <Skeleton variant="text" width={100} height={18} />
              <Skeleton variant="text" width={80} height={36} sx={{ mt: 1 }} />
              <Skeleton variant="text" width={60} height={16} sx={{ mt: 1 }} />
            </Paper>
          </Grid>
        ))}
      </Grid>

      {/* Charts row */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Skeleton variant="text" width={150} height={24} sx={{ mb: 2 }} />
            <Skeleton variant="rectangular" width="100%" height={300} />
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Skeleton variant="text" width={120} height={24} sx={{ mb: 2 }} />
            <Skeleton variant="circular" width={200} height={200} sx={{ mx: 'auto' }} />
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}

/**
 * Standardized page loading component with configurable skeleton types
 */
export function PageLoading({
  variant = 'table',
  tableColumns,
  tableRows,
  showTableToolbar = true,
  showTablePagination = true,
  cardCount,
  cardColumns,
  formFields,
  formSections,
  children,
  sx,
}: PageLoadingProps) {
  const renderContent = () => {
    switch (variant) {
      case 'table':
        return (
          <TableSkeleton
            columns={tableColumns}
            rows={tableRows}
            showToolbar={showTableToolbar}
            showPagination={showTablePagination}
          />
        );
      case 'cards':
        return <CardsSkeleton count={cardCount} columns={cardColumns} />;
      case 'form':
        return <FormSkeleton fields={formFields} sections={formSections} />;
      case 'detail':
        return <DetailSkeleton />;
      case 'dashboard':
        return <DashboardSkeleton />;
      case 'custom':
        return children;
      default:
        return <TableSkeleton />;
    }
  };

  return (
    <Box sx={sx}>
      <HeaderSkeleton />
      {renderContent()}
    </Box>
  );
}
