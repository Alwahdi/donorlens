'use client';

import { Box, CircularProgress, Typography, type CircularProgressProps } from '@mui/material';

interface LoadingSpinnerProps {
  size?: CircularProgressProps['size'];
  message?: string;
  fullScreen?: boolean;
}

/**
 * Loading spinner component
 */
export function LoadingSpinner({ size = 40, message, fullScreen = false }: LoadingSpinnerProps) {
  const content = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        p: 4,
      }}
    >
      <CircularProgress size={size} />
      {message && (
        <Typography variant="body2" color="text.secondary">
          {message}
        </Typography>
      )}
    </Box>
  );

  if (fullScreen) {
    return (
      <Box
        sx={{
          position: 'fixed',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
          zIndex: (theme) => theme.zIndex.modal + 1,
        }}
      >
        {content}
      </Box>
    );
  }

  return content;
}
