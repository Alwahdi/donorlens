'use client';

import {
  Box,
  LinearProgress,
  Typography,
  type LinearProgressProps,
  type SxProps,
  type Theme,
} from '@mui/material';

export interface ProgressBarProps extends Omit<LinearProgressProps, 'variant'> {
  value: number;
  max?: number;
  showLabel?: boolean;
  labelPosition?: 'top' | 'bottom' | 'inline' | 'inside';
  labelFormat?: (value: number, max: number) => string;
  size?: 'small' | 'medium' | 'large';
  animated?: boolean;
  sx?: SxProps<Theme>;
}

const sizeStyles = {
  small: { height: 4, borderRadius: 2 },
  medium: { height: 8, borderRadius: 4 },
  large: { height: 12, borderRadius: 6 },
};

/**
 * Progress bar component with various label positions and sizes
 */
export function ProgressBar({
  value,
  max = 100,
  showLabel = true,
  labelPosition = 'inline',
  labelFormat,
  size = 'medium',
  color = 'primary',
  animated = true,
  sx,
  ...props
}: ProgressBarProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  const defaultLabelFormat = (val: number, maxVal: number) => {
    if (maxVal === 100) {
      return `${Math.round((val / maxVal) * 100)}%`;
    }
    return `${val} / ${maxVal}`;
  };

  const label = labelFormat ? labelFormat(value, max) : defaultLabelFormat(value, max);
  const { height, borderRadius } = sizeStyles[size];

  const progressBar = (
    <LinearProgress
      variant="determinate"
      value={percentage}
      color={color}
      sx={{
        height,
        borderRadius,
        bgcolor: 'action.hover',
        '& .MuiLinearProgress-bar': {
          borderRadius,
          transition: animated ? undefined : 'none',
        },
      }}
      {...props}
    />
  );

  if (!showLabel) {
    return <Box sx={sx}>{progressBar}</Box>;
  }

  if (labelPosition === 'inside' && size === 'large') {
    return (
      <Box sx={{ position: 'relative', ...sx }}>
        {progressBar}
        <Typography
          variant="caption"
          sx={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            fontWeight: 600,
            color: percentage > 50 ? 'primary.contrastText' : 'text.primary',
          }}
        >
          {label}
        </Typography>
      </Box>
    );
  }

  if (labelPosition === 'top') {
    return (
      <Box sx={sx}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
          {label}
        </Typography>
        {progressBar}
      </Box>
    );
  }

  if (labelPosition === 'bottom') {
    return (
      <Box sx={sx}>
        {progressBar}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {label}
        </Typography>
      </Box>
    );
  }

  // Default: inline
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, ...sx }}>
      <Box sx={{ flexGrow: 1 }}>{progressBar}</Box>
      <Typography variant="body2" color="text.secondary" sx={{ minWidth: 48, textAlign: 'right' }}>
        {label}
      </Typography>
    </Box>
  );
}
