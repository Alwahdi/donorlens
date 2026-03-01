'use client';

import { createTheme, type ThemeOptions, type Theme, alpha } from '@mui/material/styles';
import { palette, gradients, surfaces, text } from './palette';

// ============================================================================
// SHADOW SYSTEM - Vercel-style tight, minimal shadows
// ============================================================================

const shadows = {
  light: {
    // Vercel-style: less blur, more defined edges
    xs: '0 1px 2px rgba(0, 0, 0, 0.05)',
    sm: '0 1px 3px rgba(0, 0, 0, 0.06)',
    md: '0 2px 6px rgba(0, 0, 0, 0.08)',
    lg: '0 4px 12px rgba(0, 0, 0, 0.1)',
    xl: '0 8px 24px rgba(0, 0, 0, 0.12)',
    '2xl': '0 12px 36px rgba(0, 0, 0, 0.15)',
    inner: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
    // Minimal colored shadows
    brand: `0 2px 8px ${alpha(palette.brand[500], 0.12)}`,
    brandLg: `0 4px 16px ${alpha(palette.brand[500], 0.15)}`,
  },
  dark: {
    // Vercel-style: less blur, more defined edges
    xs: '0 1px 2px rgba(0, 0, 0, 0.25)',
    sm: '0 1px 3px rgba(0, 0, 0, 0.3)',
    md: '0 2px 6px rgba(0, 0, 0, 0.35)',
    lg: '0 4px 12px rgba(0, 0, 0, 0.4)',
    xl: '0 8px 24px rgba(0, 0, 0, 0.45)',
    '2xl': '0 12px 36px rgba(0, 0, 0, 0.5)',
    inner: 'inset 0 1px 2px rgba(0, 0, 0, 0.2)',
    brand: `0 2px 8px ${alpha(palette.brand[400], 0.12)}`,
    brandLg: `0 4px 16px ${alpha(palette.brand[400], 0.15)}`,
  },
};

// ============================================================================
// TRANSITIONS - Quick, subtle animations (Vercel-style)
// ============================================================================

const transitions = {
  // Durations - Tighter 150-200ms for Vercel/Notion feel
  duration: {
    instant: 50,
    fast: 100,
    normal: 150,
    slow: 200,
    slower: 300,
  },
  // Easings - Smooth, no bounce
  easing: {
    standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
    decelerate: 'cubic-bezier(0, 0, 0.2, 1)',
    accelerate: 'cubic-bezier(0.4, 0, 1, 1)',
    sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
    smooth: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
  },
};

// ============================================================================
// LIGHT THEME OPTIONS
// ============================================================================

function getLightThemeOptions(): ThemeOptions {
  return {
    palette: {
      mode: 'light',
      primary: {
        main: palette.brand[500],
        light: palette.brand[400],
        dark: palette.brand[600],
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: palette.accent[500],
        light: palette.accent[400],
        dark: palette.accent[600],
        contrastText: '#FFFFFF',
      },
      error: {
        main: palette.red[500],
        light: palette.red[100],
        dark: palette.red[700],
        contrastText: '#FFFFFF',
      },
      warning: {
        main: palette.amber[500],
        light: palette.amber[100],
        dark: palette.amber[700],
        contrastText: '#FFFFFF',
      },
      info: {
        main: palette.blue[500],
        light: palette.blue[100],
        dark: palette.blue[700],
        contrastText: '#FFFFFF',
      },
      success: {
        main: palette.green[500],
        light: palette.green[100],
        dark: palette.green[700],
        contrastText: '#FFFFFF',
      },
      background: {
        default: surfaces.light.background.base,
        paper: surfaces.light.surface.default,
      },
      text: {
        primary: text.light.primary,
        secondary: text.light.secondary,
        disabled: text.light.disabled,
      },
      divider: surfaces.light.border.default,
      action: {
        active: palette.gray[600],
        hover: 'rgba(0, 0, 0, 0.03)',
        selected: alpha(palette.brand[500], 0.08),
        disabled: palette.gray[400],
        disabledBackground: palette.gray[100],
        focus: alpha(palette.brand[500], 0.1),
      },
    },
  };
}

// ============================================================================
// DARK THEME OPTIONS
// ============================================================================

function getDarkThemeOptions(): ThemeOptions {
  return {
    palette: {
      mode: 'dark',
      primary: {
        main: palette.brand[400],
        light: palette.brand[300],
        dark: palette.brand[500],
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: palette.accent[400],
        light: palette.accent[300],
        dark: palette.accent[500],
        contrastText: '#FFFFFF',
      },
      error: {
        main: palette.red[400],
        light: palette.red[300],
        dark: palette.red[500],
        contrastText: '#FFFFFF',
      },
      warning: {
        main: palette.amber[400],
        light: palette.amber[300],
        dark: palette.amber[500],
        contrastText: palette.gray[900],
      },
      info: {
        main: palette.blue[400],
        light: palette.blue[300],
        dark: palette.blue[500],
        contrastText: '#FFFFFF',
      },
      success: {
        main: palette.green[400],
        light: palette.green[300],
        dark: palette.green[500],
        contrastText: '#FFFFFF',
      },
      background: {
        default: surfaces.dark.background.base,
        paper: surfaces.dark.surface.default,
      },
      text: {
        primary: text.dark.primary,
        secondary: text.dark.secondary,
        disabled: text.dark.disabled,
      },
      divider: surfaces.dark.border.default,
      action: {
        active: palette.gray[400],
        hover: 'rgba(255, 255, 255, 0.04)',
        selected: alpha(palette.brand[400], 0.16),
        disabled: palette.gray[600],
        disabledBackground: palette.gray[800],
        focus: alpha(palette.brand[400], 0.2),
      },
    },
  };
}

// ============================================================================
// COMMON THEME OPTIONS
// ============================================================================

function getCommonThemeOptions(mode: 'light' | 'dark'): ThemeOptions {
  const isLight = mode === 'light';
  const shadowSet = isLight ? shadows.light : shadows.dark;

  return {
    typography: {
      // Body font: Inter (similar to Stack Sans Text) - weight 400
      fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      // Heading font: Outfit (similar to Stack Sans Headline)
      // h1, h2: weight 700 | h3, h4, h5: weight 500
      h1: {
        fontFamily: '"Outfit", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: '2.25rem',
        fontWeight: 700,
        lineHeight: 1.2,
        letterSpacing: '-0.03em',
      },
      h2: {
        fontFamily: '"Outfit", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: '1.875rem',
        fontWeight: 700,
        lineHeight: 1.25,
        letterSpacing: '-0.025em',
      },
      h3: {
        fontFamily: '"Outfit", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: '1.5rem',
        fontWeight: 500,
        lineHeight: 1.3,
        letterSpacing: '-0.02em',
      },
      h4: {
        fontFamily: '"Outfit", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: '1.25rem',
        fontWeight: 500,
        lineHeight: 1.35,
        letterSpacing: '-0.015em',
      },
      h5: {
        fontFamily: '"Outfit", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: '1rem',
        fontWeight: 500,
        lineHeight: 1.4,
        letterSpacing: '-0.015em',
      },
      h6: {
        fontFamily: '"Outfit", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: '0.875rem',
        fontWeight: 500,
        lineHeight: 1.5,
        letterSpacing: '-0.01em',
      },
      subtitle1: {
        fontSize: '1rem',
        fontWeight: 500,
        lineHeight: 1.5,
        letterSpacing: '-0.01em',
      },
      subtitle2: {
        fontSize: '0.875rem',
        fontWeight: 500,
        lineHeight: 1.5,
        letterSpacing: '-0.01em',
      },
      body1: {
        fontSize: '0.9375rem',
        fontWeight: 400,
        lineHeight: 1.6,
        letterSpacing: '-0.01em',
      },
      body2: {
        fontSize: '0.875rem',
        fontWeight: 400,
        lineHeight: 1.55,
        letterSpacing: '-0.01em',
      },
      caption: {
        fontSize: '0.75rem',
        fontWeight: 400,
        lineHeight: 1.5,
        letterSpacing: '-0.005em',
      },
      overline: {
        fontSize: '0.6875rem',
        fontWeight: 500,
        lineHeight: 1.5,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
      },
      button: {
        fontSize: '0.875rem',
        fontWeight: 500,
        lineHeight: 1.5,
        textTransform: 'none',
        letterSpacing: '-0.01em',
      },
    },

    shape: {
      borderRadius: 8, // Base 8px - Vercel/Notion style
    },

    shadows: [
      'none',
      shadowSet.xs,
      shadowSet.sm,
      shadowSet.sm,
      shadowSet.md,
      shadowSet.md,
      shadowSet.md,
      shadowSet.lg,
      shadowSet.lg,
      shadowSet.lg,
      shadowSet.lg,
      shadowSet.xl,
      shadowSet.xl,
      shadowSet.xl,
      shadowSet.xl,
      shadowSet.xl,
      shadowSet['2xl'],
      shadowSet['2xl'],
      shadowSet['2xl'],
      shadowSet['2xl'],
      shadowSet['2xl'],
      shadowSet['2xl'],
      shadowSet['2xl'],
      shadowSet['2xl'],
      shadowSet['2xl'],
    ],

    transitions: {
      duration: {
        shortest: transitions.duration.instant,
        shorter: transitions.duration.fast,
        short: transitions.duration.fast,
        standard: transitions.duration.normal,
        complex: transitions.duration.slow,
        enteringScreen: transitions.duration.normal,
        leavingScreen: transitions.duration.fast,
      },
      easing: {
        easeInOut: transitions.easing.standard,
        easeOut: transitions.easing.decelerate,
        easeIn: transitions.easing.accelerate,
        sharp: transitions.easing.smooth,
      },
    },

    components: {
      // ========================================================================
      // BUTTONS - Flat, minimal (Vercel-style) with brightness shift hover
      // ========================================================================
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 6,
            padding: '8px 16px',
            fontWeight: 500,
            fontSize: '0.875rem',
            transition: `background-color ${transitions.duration.normal}ms ${transitions.easing.smooth}, filter ${transitions.duration.normal}ms ${transitions.easing.smooth}, border-color ${transitions.duration.normal}ms ${transitions.easing.smooth}`,
            // No transform on hover - cleaner, use brightness instead
          },
          contained: {
            boxShadow: 'none',
            '&:hover': {
              boxShadow: 'none',
              filter: 'brightness(0.92)',
            },
            '&:active': {
              filter: 'brightness(0.88)',
            },
          },
          containedPrimary: {
            background: palette.brand[500],
            backgroundColor: palette.brand[500],
            '&:hover': {
              background: palette.brand[600],
              backgroundColor: palette.brand[600],
              filter: 'none',
            },
            '&:focus-visible': {
              outline: `2px solid ${palette.brand[500]}`,
              outlineOffset: '2px',
            },
          },
          outlined: {
            borderWidth: '1px',
            borderColor: isLight ? surfaces.light.border.default : surfaces.dark.border.default,
            '&:hover': {
              borderWidth: '1px',
              backgroundColor: isLight ? 'rgba(0, 0, 0, 0.02)' : 'rgba(255, 255, 255, 0.04)',
              borderColor: isLight ? surfaces.light.border.emphasis : surfaces.dark.border.emphasis,
            },
          },
          text: {
            '&:hover': {
              backgroundColor: isLight ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.06)',
            },
          },
          sizeSmall: {
            padding: '5px 12px',
            fontSize: '0.8125rem',
          },
          sizeLarge: {
            padding: '10px 20px',
            fontSize: '0.9375rem',
          },
        },
        defaultProps: {
          disableElevation: true,
        },
      },

      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: 6,
            transition: `background-color ${transitions.duration.fast}ms ${transitions.easing.smooth}`,
            '&:hover': {
              backgroundColor: isLight ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.06)',
              // No scale transform - cleaner
            },
          },
        },
      },

      // ========================================================================
      // CARDS - Minimal, border-focused (Notion-style)
      // ========================================================================
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 10, // Cards: 10px
            boxShadow: 'none',
            border: `1px solid ${isLight ? surfaces.light.border.default : surfaces.dark.border.default}`,
            transition: `border-color ${transitions.duration.normal}ms ${transitions.easing.smooth}, background-color ${transitions.duration.normal}ms ${transitions.easing.smooth}`,
            '&:hover': {
              borderColor: isLight ? surfaces.light.border.emphasis : surfaces.dark.border.emphasis,
            },
          },
        },
        variants: [
          {
            props: { variant: 'outlined' },
            style: {
              boxShadow: 'none',
              border: `1px solid ${isLight ? surfaces.light.border.default : surfaces.dark.border.default}`,
              '&:hover': {
                borderColor: isLight
                  ? surfaces.light.border.emphasis
                  : surfaces.dark.border.emphasis,
              },
            },
          },
        ],
      },

      MuiCardContent: {
        styleOverrides: {
          root: {
            padding: 20,
            '&:last-child': {
              paddingBottom: 20,
            },
          },
        },
      },

      MuiCardActionArea: {
        styleOverrides: {
          root: {
            transition: `background-color ${transitions.duration.fast}ms ${transitions.easing.smooth}`,
            '&:hover': {
              backgroundColor: isLight ? 'rgba(0, 0, 0, 0.02)' : 'rgba(255, 255, 255, 0.02)',
            },
          },
        },
      },

      // ========================================================================
      // INPUTS - Clean, subtle borders
      // ========================================================================
      MuiTextField: {
        defaultProps: {
          variant: 'outlined',
          size: 'small',
        },
      },

      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 6,
            transition: `border-color ${transitions.duration.fast}ms ${transitions.easing.smooth}, box-shadow ${transitions.duration.fast}ms ${transitions.easing.smooth}`,
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: isLight ? surfaces.light.border.emphasis : surfaces.dark.border.emphasis,
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: palette.brand[500],
              borderWidth: '1.5px',
              boxShadow: `0 0 0 3px ${alpha(palette.brand[500], 0.15)}`,
            },
          },
          notchedOutline: {
            borderColor: isLight ? surfaces.light.border.default : surfaces.dark.border.default,
            borderWidth: '1px',
            transition: `border-color ${transitions.duration.fast}ms ${transitions.easing.smooth}`,
          },
          input: {
            padding: '10px 12px',
            '&::placeholder': {
              color: isLight ? palette.gray[400] : palette.gray[500],
              opacity: 1,
            },
          },
        },
      },

      MuiInputLabel: {
        styleOverrides: {
          root: {
            color: isLight ? palette.gray[500] : palette.gray[400],
            '&.Mui-focused': {
              color: palette.brand[500],
            },
          },
        },
      },

      MuiSelect: {
        styleOverrides: {
          select: {
            padding: '10px 12px',
          },
        },
      },

      // ========================================================================
      // CHIPS - Compact, subtle
      // ========================================================================
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 4,
            fontWeight: 500,
            fontSize: '0.75rem',
            height: 24,
          },
          filled: {
            '&.MuiChip-colorDefault': {
              backgroundColor: isLight ? palette.gray[100] : palette.gray[800],
              color: isLight ? palette.gray[600] : palette.gray[300],
            },
          },
          outlined: {
            borderWidth: '1px',
          },
          colorSuccess: {
            backgroundColor: isLight ? palette.green[50] : alpha(palette.green[500], 0.12),
            color: isLight ? palette.green[700] : palette.green[400],
            borderColor: isLight ? palette.green[200] : palette.green[800],
          },
          colorError: {
            backgroundColor: isLight ? palette.red[50] : alpha(palette.red[500], 0.12),
            color: isLight ? palette.red[700] : palette.red[400],
            borderColor: isLight ? palette.red[200] : palette.red[800],
          },
          colorWarning: {
            backgroundColor: isLight ? palette.amber[50] : alpha(palette.amber[500], 0.12),
            color: isLight ? palette.amber[700] : palette.amber[400],
            borderColor: isLight ? palette.amber[200] : palette.amber[800],
          },
          colorInfo: {
            backgroundColor: isLight ? palette.blue[50] : alpha(palette.blue[500], 0.12),
            color: isLight ? palette.blue[700] : palette.blue[400],
            borderColor: isLight ? palette.blue[200] : palette.blue[800],
          },
          sizeSmall: {
            height: 20,
            fontSize: '0.6875rem',
          },
        },
      },

      // ========================================================================
      // TABLES - Clean, minimal
      // ========================================================================
      MuiTableContainer: {
        styleOverrides: {
          root: {
            borderRadius: 8,
          },
        },
      },

      MuiTableHead: {
        styleOverrides: {
          root: {
            backgroundColor: 'transparent',
          },
        },
      },

      MuiTableCell: {
        styleOverrides: {
          root: {
            borderColor: isLight ? surfaces.light.border.subtle : surfaces.dark.border.subtle,
            padding: '12px 16px',
          },
          head: {
            fontWeight: 500,
            color: isLight ? palette.gray[500] : palette.gray[400],
            backgroundColor: 'transparent',
            fontSize: '0.75rem',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            borderBottomWidth: '1px',
            borderBottomColor: isLight
              ? surfaces.light.border.default
              : surfaces.dark.border.default,
          },
        },
      },

      MuiTableRow: {
        styleOverrides: {
          root: {
            transition: `background-color ${transitions.duration.fast}ms ${transitions.easing.smooth}`,
            '&:hover': {
              backgroundColor: isLight ? 'rgba(0, 0, 0, 0.01)' : 'rgba(255, 255, 255, 0.02)',
            },
            '&.Mui-selected': {
              backgroundColor: isLight ? palette.brand[50] : alpha(palette.brand[500], 0.12),
              '&:hover': {
                backgroundColor: isLight ? palette.brand[100] : alpha(palette.brand[500], 0.16),
              },
            },
          },
        },
      },

      // ========================================================================
      // DIALOGS & MODALS - Clean, bordered
      // ========================================================================
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 12,
            boxShadow: shadowSet.xl,
            border: `1px solid ${isLight ? surfaces.light.border.default : surfaces.dark.border.default}`,
          },
        },
      },

      MuiDialogTitle: {
        styleOverrides: {
          root: {
            fontSize: '1.125rem',
            fontWeight: 600,
            padding: '20px 24px 16px',
          },
        },
      },

      MuiDialogContent: {
        styleOverrides: {
          root: {
            padding: '16px 24px',
          },
        },
      },

      MuiDialogActions: {
        styleOverrides: {
          root: {
            padding: '16px 24px 20px',
            gap: 8,
          },
        },
      },

      // ========================================================================
      // MENUS & POPOVERS - Tight, clean
      // ========================================================================
      MuiMenu: {
        styleOverrides: {
          paper: {
            borderRadius: 8,
            boxShadow: shadowSet.md,
            border: `1px solid ${isLight ? surfaces.light.border.default : surfaces.dark.border.default}`,
            marginTop: 4,
          },
        },
      },

      MuiMenuItem: {
        styleOverrides: {
          root: {
            borderRadius: 4,
            margin: '2px 6px',
            padding: '8px 10px',
            fontSize: '0.875rem',
            transition: `background-color ${transitions.duration.fast}ms ${transitions.easing.smooth}`,
            '&:hover': {
              backgroundColor: isLight ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.06)',
            },
            '&.Mui-selected': {
              backgroundColor: isLight ? palette.brand[50] : alpha(palette.brand[500], 0.12),
              '&:hover': {
                backgroundColor: isLight ? palette.brand[100] : alpha(palette.brand[500], 0.16),
              },
            },
          },
        },
      },

      MuiPopover: {
        styleOverrides: {
          paper: {
            borderRadius: 8,
            boxShadow: shadowSet.md,
            border: `1px solid ${isLight ? surfaces.light.border.default : surfaces.dark.border.default}`,
          },
        },
      },

      // ========================================================================
      // TOOLTIPS
      // ========================================================================
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: isLight ? palette.gray[900] : palette.gray[100],
            color: isLight ? palette.white : palette.gray[900],
            fontSize: '0.75rem',
            fontWeight: 500,
            padding: '6px 10px',
            borderRadius: 6,
            boxShadow: shadowSet.sm,
          },
          arrow: {
            color: isLight ? palette.gray[900] : palette.gray[100],
          },
        },
      },

      // ========================================================================
      // ALERTS - Subtle with border
      // ========================================================================
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            padding: '10px 14px',
            border: '1px solid',
          },
          standardSuccess: {
            backgroundColor: isLight ? palette.green[50] : alpha(palette.green[500], 0.1),
            borderColor: isLight ? palette.green[200] : palette.green[800],
            color: isLight ? palette.green[800] : palette.green[300],
            '& .MuiAlert-icon': {
              color: palette.green[500],
            },
          },
          standardError: {
            backgroundColor: isLight ? palette.red[50] : alpha(palette.red[500], 0.1),
            borderColor: isLight ? palette.red[200] : palette.red[800],
            color: isLight ? palette.red[800] : palette.red[300],
            '& .MuiAlert-icon': {
              color: palette.red[500],
            },
          },
          standardWarning: {
            backgroundColor: isLight ? palette.amber[50] : alpha(palette.amber[500], 0.1),
            borderColor: isLight ? palette.amber[200] : palette.amber[800],
            color: isLight ? palette.amber[800] : palette.amber[300],
            '& .MuiAlert-icon': {
              color: palette.amber[500],
            },
          },
          standardInfo: {
            backgroundColor: isLight ? palette.blue[50] : alpha(palette.blue[500], 0.1),
            borderColor: isLight ? palette.blue[200] : palette.blue[800],
            color: isLight ? palette.blue[800] : palette.blue[300],
            '& .MuiAlert-icon': {
              color: palette.blue[500],
            },
          },
        },
      },

      // ========================================================================
      // AVATARS
      // ========================================================================
      MuiAvatar: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            fontSize: '0.875rem',
          },
          colorDefault: {
            backgroundColor: palette.brand[100],
            color: palette.brand[700],
          },
        },
      },

      MuiAvatarGroup: {
        styleOverrides: {
          root: {
            '& .MuiAvatar-root': {
              borderColor: isLight ? palette.white : palette.gray[900],
              borderWidth: 2,
            },
          },
        },
      },

      // ========================================================================
      // BADGES
      // ========================================================================
      MuiBadge: {
        styleOverrides: {
          badge: {
            fontWeight: 600,
            fontSize: '0.6875rem',
          },
        },
      },

      // ========================================================================
      // TABS - Minimal underline
      // ========================================================================
      MuiTabs: {
        styleOverrides: {
          root: {
            minHeight: 40,
          },
          indicator: {
            height: 2,
            borderRadius: 0,
          },
        },
      },

      MuiTab: {
        styleOverrides: {
          root: {
            minHeight: 40,
            fontWeight: 500,
            fontSize: '0.875rem',
            textTransform: 'none',
            padding: '8px 16px',
            transition: `color ${transitions.duration.fast}ms ${transitions.easing.smooth}`,
          },
        },
      },

      // ========================================================================
      // BREADCRUMBS
      // ========================================================================
      MuiBreadcrumbs: {
        styleOverrides: {
          separator: {
            color: isLight ? palette.gray[300] : palette.gray[600],
          },
        },
      },

      // ========================================================================
      // LISTS - Left border selection (Notion-style)
      // ========================================================================
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 6,
            borderLeft: '2px solid transparent',
            transition: `all ${transitions.duration.fast}ms ${transitions.easing.smooth}`,
            '&.Mui-selected': {
              backgroundColor: 'transparent',
              borderLeftColor: palette.brand[500],
              color: palette.brand[600],
              '&:hover': {
                backgroundColor: isLight ? 'rgba(0, 0, 0, 0.02)' : 'rgba(255, 255, 255, 0.04)',
              },
              '& .MuiListItemIcon-root': {
                color: palette.brand[600],
              },
              '& .MuiListItemText-primary': {
                fontWeight: 500,
              },
            },
            '&:hover': {
              backgroundColor: isLight ? 'rgba(0, 0, 0, 0.02)' : 'rgba(255, 255, 255, 0.04)',
            },
          },
        },
      },

      // ========================================================================
      // DRAWER - Clean border
      // ========================================================================
      MuiDrawer: {
        styleOverrides: {
          paper: {
            borderRight: `1px solid ${isLight ? surfaces.light.border.default : surfaces.dark.border.default}`,
          },
        },
      },

      // ========================================================================
      // APP BAR - Subtle blur, clean border
      // ========================================================================
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundColor: isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(10, 10, 10, 0.85)',
            backdropFilter: 'blur(12px)',
            boxShadow: 'none',
            borderBottom: `1px solid ${isLight ? surfaces.light.border.default : surfaces.dark.border.default}`,
          },
        },
      },

      // ========================================================================
      // SKELETON
      // ========================================================================
      MuiSkeleton: {
        styleOverrides: {
          root: {
            backgroundColor: isLight ? palette.gray[100] : palette.gray[800],
          },
          rounded: {
            borderRadius: 6,
          },
        },
        defaultProps: {
          animation: 'wave',
        },
      },

      // ========================================================================
      // DIVIDER
      // ========================================================================
      MuiDivider: {
        styleOverrides: {
          root: {
            borderColor: isLight ? surfaces.light.border.subtle : surfaces.dark.border.subtle,
          },
        },
      },

      // ========================================================================
      // LINEAR PROGRESS
      // ========================================================================
      MuiLinearProgress: {
        styleOverrides: {
          root: {
            borderRadius: 2,
            height: 4,
            backgroundColor: isLight ? palette.gray[100] : palette.gray[800],
          },
          bar: {
            borderRadius: 2,
          },
        },
      },

      // ========================================================================
      // CIRCULAR PROGRESS
      // ========================================================================
      MuiCircularProgress: {
        styleOverrides: {
          root: {
            color: palette.brand[500],
          },
        },
      },

      // ========================================================================
      // SWITCH - Smaller, cleaner
      // ========================================================================
      MuiSwitch: {
        styleOverrides: {
          root: {
            width: 40,
            height: 22,
            padding: 0,
          },
          switchBase: {
            padding: 2,
            '&.Mui-checked': {
              transform: 'translateX(18px)',
              '& + .MuiSwitch-track': {
                backgroundColor: palette.brand[500],
                opacity: 1,
              },
            },
          },
          thumb: {
            width: 18,
            height: 18,
            boxShadow: shadowSet.xs,
          },
          track: {
            borderRadius: 11,
            backgroundColor: isLight ? palette.gray[200] : palette.gray[600],
            opacity: 1,
          },
        },
      },

      // ========================================================================
      // CSS BASELINE
      // ========================================================================
      MuiCssBaseline: {
        styleOverrides: {
          html: {
            scrollBehavior: 'smooth',
          },
          body: {
            scrollbarWidth: 'thin',
            scrollbarColor: `${isLight ? palette.gray[300] : palette.gray[700]} transparent`,
            '&::-webkit-scrollbar': {
              width: 8,
              height: 8,
            },
            '&::-webkit-scrollbar-track': {
              background: 'transparent',
            },
            '&::-webkit-scrollbar-thumb': {
              backgroundColor: isLight ? palette.gray[300] : palette.gray[700],
              borderRadius: 4,
              '&:hover': {
                backgroundColor: isLight ? palette.gray[400] : palette.gray[600],
              },
            },
          },
          '::selection': {
            backgroundColor: alpha(palette.brand[500], 0.2),
            color: isLight ? palette.gray[900] : palette.gray[50],
          },
        },
      },
    },
  };
}

// ============================================================================
// THEME CREATOR
// ============================================================================

/**
 * Create a DonorLens theme
 */
export function createDLTheme(mode: 'light' | 'dark' = 'light'): Theme {
  const modeOptions = mode === 'light' ? getLightThemeOptions() : getDarkThemeOptions();
  const commonOptions = getCommonThemeOptions(mode);

  // Deep merge the options
  const theme = createTheme({
    ...commonOptions,
    ...modeOptions,
    palette: {
      ...modeOptions.palette,
    },
  });

  return theme;
}

// ============================================================================
// PRE-CREATED THEMES
// ============================================================================

/** Light theme instance */
export const lightTheme = createDLTheme('light');

/** Dark theme instance */
export const darkTheme = createDLTheme('dark');

// ============================================================================
// EXPORTS
// ============================================================================

export { shadows, transitions, gradients };
