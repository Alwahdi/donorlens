/**
 * DonorLens Color System — Navy + Gradient
 *
 * Design language:
 * - Deep navy as primary brand color (#133F71)
 * - Navy-to-sky gradient atmosphere
 * - Blue-black dark mode with visible navy depth
 * - WCAG 2.2 AA accessible
 */

// ============================================================================
// CORE PALETTE - Raw color values
// ============================================================================

export const palette = {
  // ---------------------------------------------------------------------------
  // Primary Brand — Deep Navy (#133F71)
  // Rich, confident navy — premium enterprise feel
  // ---------------------------------------------------------------------------
  brand: {
    25: '#F0F5FB',
    50: '#DAEAF8',
    100: '#B0D0EF',
    200: '#7FB1E3',
    300: '#4A90D6',
    400: '#2B72C8',
    500: '#133F71', // Primary — deep navy
    600: '#0F3460',
    700: '#0C2A50',
    800: '#08203E',
    900: '#05142A',
    950: '#020A17',
  },

  // ---------------------------------------------------------------------------
  // Secondary/Accent — Sky Blue (#2B8FCC)
  // Lighter navy-family accent for CTAs and complementary states
  // ---------------------------------------------------------------------------
  accent: {
    25: '#EFF8FF',
    50: '#DAEEF9',
    100: '#B0D9F2',
    200: '#7DC1E9',
    300: '#46A8DF',
    400: '#2B8FCC', // Sky blue accent
    500: '#1F75AD',
    600: '#175C8A',
    700: '#10446A',
    800: '#0A2E4E',
    900: '#051D34',
    950: '#030F1C',
  },

  // ---------------------------------------------------------------------------
  // Neutral/Gray - Slate tones for sophistication
  // Slightly cooler than pure gray for modern feel
  // ---------------------------------------------------------------------------
  gray: {
    25: '#FCFCFD',
    50: '#F8FAFC',
    100: '#F1F5F9',
    200: '#E2E8F0',
    300: '#CBD5E1',
    400: '#94A3B8',
    500: '#64748B',
    600: '#475569',
    700: '#334155',
    800: '#1E293B',
    900: '#0F172A',
    950: '#020617',
  },

  // ---------------------------------------------------------------------------
  // Semantic Colors - Optimized for clarity and accessibility
  // ---------------------------------------------------------------------------

  // Success - Emerald green
  green: {
    25: '#F0FDF4',
    50: '#ECFDF5',
    100: '#D1FAE5',
    200: '#A7F3D0',
    300: '#6EE7B7',
    400: '#34D399',
    500: '#10B981',
    600: '#059669',
    700: '#047857',
    800: '#065F46',
    900: '#064E3B',
    950: '#022C22',
  },

  // Warning - Amber (more visible than orange)
  amber: {
    25: '#FFFBEB',
    50: '#FEF3C7',
    100: '#FDE68A',
    200: '#FCD34D',
    300: '#FBBF24',
    400: '#F59E0B',
    500: '#D97706',
    600: '#B45309',
    700: '#92400E',
    800: '#78350F',
    900: '#633112',
    950: '#451A03',
  },

  // Error - Rose red (softer than pure red)
  red: {
    25: '#FFF1F2',
    50: '#FFE4E6',
    100: '#FECDD3',
    200: '#FDA4AF',
    300: '#FB7185',
    400: '#F43F5E',
    500: '#E11D48',
    600: '#BE123C',
    700: '#9F1239',
    800: '#881337',
    900: '#701A3A',
    950: '#4C0519',
  },

  // Info - Sky blue
  blue: {
    25: '#F0F9FF',
    50: '#E0F2FE',
    100: '#BAE6FD',
    200: '#7DD3FC',
    300: '#38BDF8',
    400: '#0EA5E9',
    500: '#0284C7',
    600: '#0369A1',
    700: '#075985',
    800: '#0C4A6E',
    900: '#0A3D5C',
    950: '#082F49',
  },

  // Orange - For special highlights
  orange: {
    25: '#FFF7ED',
    50: '#FFEDD5',
    100: '#FED7AA',
    200: '#FDBA74',
    300: '#FB923C',
    400: '#F97316',
    500: '#EA580C',
    600: '#C2410C',
    700: '#9A3412',
    800: '#7C2D12',
    900: '#6B2710',
    950: '#431407',
  },

  // Pink - For special accents
  pink: {
    25: '#FDF2F8',
    50: '#FCE7F3',
    100: '#FBCFE8',
    200: '#F9A8D4',
    300: '#F472B6',
    400: '#EC4899',
    500: '#DB2777',
    600: '#BE185D',
    700: '#9D174D',
    800: '#831843',
    900: '#6B1E3D',
    950: '#500724',
  },

  // ---------------------------------------------------------------------------
  // Special Colors
  // ---------------------------------------------------------------------------

  white: '#FFFFFF',
  black: '#000000',

  // Transparent overlays
  overlay: {
    light: 'rgba(255, 255, 255, 0.8)',
    dark: 'rgba(0, 0, 0, 0.5)',
    darker: 'rgba(0, 0, 0, 0.7)',
  },
} as const;

// ============================================================================
// SEMANTIC TOKENS - Contextual color meanings
// ============================================================================

export const semanticColors = {
  // Status colors
  status: {
    success: palette.green[500],
    successLight: palette.green[50],
    successDark: palette.green[700],

    warning: palette.amber[500],
    warningLight: palette.amber[50],
    warningDark: palette.amber[700],

    error: palette.red[500],
    errorLight: palette.red[50],
    errorDark: palette.red[700],

    info: palette.blue[500],
    infoLight: palette.blue[50],
    infoDark: palette.blue[700],
  },

  // Donation status
  donation: {
    pending: palette.amber[500],
    pendingBg: palette.amber[50],
    completed: palette.green[500],
    completedBg: palette.green[50],
    refunded: palette.gray[500],
    refundedBg: palette.gray[100],
    cancelled: palette.red[500],
    cancelledBg: palette.red[50],
  },

  // Contact/Donor status
  donor: {
    active: palette.green[500],
    activeBg: palette.green[50],
    lapsed: palette.amber[500],
    lapsedBg: palette.amber[50],
    prospect: palette.blue[500],
    prospectBg: palette.blue[50],
    inactive: palette.gray[400],
    inactiveBg: palette.gray[100],
  },

  // Campaign status
  campaign: {
    draft: palette.gray[500],
    draftBg: palette.gray[100],
    active: palette.green[500],
    activeBg: palette.green[50],
    paused: palette.amber[500],
    pausedBg: palette.amber[50],
    completed: palette.brand[500],
    completedBg: palette.brand[50],
  },
} as const;

// ============================================================================
// GRADIENTS - For visual richness
// ============================================================================

export const gradients = {
  // Primary brand gradients — deep navy
  brand: {
    primary: 'linear-gradient(135deg, #133F71 0%, #0C2A50 100%)',
    soft: 'linear-gradient(135deg, #DAEAF8 0%, #B0D0EF 100%)',
    vibrant: 'linear-gradient(135deg, #2B72C8 0%, #133F71 50%, #0C2A50 100%)',
    radial: 'radial-gradient(circle at top right, #4A90D6 0%, #133F71 50%, #0C2A50 100%)',
  },

  // Accent gradients — navy to sky
  accent: {
    primary: 'linear-gradient(135deg, #2B8FCC 0%, #1F75AD 100%)',
    soft: 'linear-gradient(135deg, #DAEEF9 0%, #B0D9F2 100%)',
  },

  // Mesh gradients — navy atmosphere
  mesh: {
    light: `
      radial-gradient(at 40% 20%, rgba(19, 63, 113, 0.05) 0px, transparent 50%),
      radial-gradient(at 80% 0%, rgba(43, 143, 204, 0.04) 0px, transparent 50%),
      radial-gradient(at 0% 50%, rgba(19, 63, 113, 0.04) 0px, transparent 50%),
      radial-gradient(at 80% 50%, rgba(43, 143, 204, 0.03) 0px, transparent 50%),
      radial-gradient(at 0% 100%, rgba(19, 63, 113, 0.04) 0px, transparent 50%)
    `,
    dark: `
      radial-gradient(at 40% 20%, rgba(43, 114, 200, 0.12) 0px, transparent 50%),
      radial-gradient(at 80% 0%, rgba(43, 143, 204, 0.08) 0px, transparent 50%),
      radial-gradient(at 0% 50%, rgba(43, 114, 200, 0.07) 0px, transparent 50%),
      radial-gradient(at 80% 50%, rgba(43, 143, 204, 0.05) 0px, transparent 50%),
      radial-gradient(at 0% 100%, rgba(43, 114, 200, 0.09) 0px, transparent 50%)
    `,
  },

  // Card gradients
  card: {
    highlight: 'linear-gradient(135deg, rgba(19, 63, 113, 0.04) 0%, rgba(43, 143, 204, 0.03) 100%)',
    glass: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.7) 100%)',
    glassDark: 'linear-gradient(135deg, rgba(16, 28, 46, 0.95) 0%, rgba(16, 28, 46, 0.8) 100%)',
  },

  // Stat card gradients by type
  stats: {
    donations: 'linear-gradient(135deg, #133F71 0%, #0C2A50 100%)',
    contacts: 'linear-gradient(135deg, #2B8FCC 0%, #1F75AD 100%)',
    campaigns: 'linear-gradient(135deg, #F2994A 0%, #E07B2A 100%)',
    growth: 'linear-gradient(135deg, #26b87a 0%, #1a9660 100%)',
  },

  // Chart area gradients
  chart: {
    primary: 'linear-gradient(180deg, rgba(19, 63, 113, 0.3) 0%, rgba(19, 63, 113, 0) 100%)',
    success: 'linear-gradient(180deg, rgba(38, 184, 122, 0.25) 0%, rgba(38, 184, 122, 0) 100%)',
    danger: 'linear-gradient(180deg, rgba(235, 87, 87, 0.25) 0%, rgba(235, 87, 87, 0) 100%)',
  },
} as const;

// ============================================================================
// SURFACE COLORS - For layered UI depth
// ============================================================================

export const surfaces = {
  light: {
    // Background layers — white with navy tint
    background: {
      base: '#FFFFFF',
      subtle: '#F4F7FB', // Barely-there navy wash
      muted: '#EDF2F7',
    },

    // Surface layers
    surface: {
      default: '#FFFFFF',
      raised: '#FFFFFF',
      overlay: '#FFFFFF',
    },

    // Interactive surface states
    interactive: {
      default: 'transparent',
      hover: 'rgba(19, 63, 113, 0.03)',
      active: 'rgba(19, 63, 113, 0.06)',
      selected: palette.brand[50],
      selectedHover: palette.brand[100],
    },

    // Border colors — cool blue-gray
    border: {
      subtle: 'rgba(19, 63, 113, 0.06)',
      default: '#CCD9E8',
      emphasis: 'rgba(19, 63, 113, 0.2)',
      strong: 'rgba(19, 63, 113, 0.3)',
      brand: palette.brand[500],
    },
  },

  dark: {
    // Background layers — deep navy scale
    background: {
      base: '#080F1A', // Main app background
      subtle: '#060C17', // Sidebar (deeper)
      muted: '#101C2E', // Cards, panels
    },

    // Surface layers — navy depth progression
    surface: {
      default: '#101C2E', // Cards
      raised: '#131F30', // Modals, elevated panels
      overlay: '#182436', // Dropdowns, popovers
    },

    // Interactive states
    interactive: {
      default: 'transparent',
      hover: 'rgba(59, 125, 216, 0.08)',
      active: 'rgba(59, 125, 216, 0.12)',
      selected: 'rgba(59, 125, 216, 0.15)',
      selectedHover: 'rgba(59, 125, 216, 0.2)',
    },

    // Border colors — navy-tinted subtle lines
    border: {
      subtle: 'rgba(59, 125, 216, 0.1)',
      default: '#1A2D42',
      emphasis: 'rgba(59, 125, 216, 0.2)',
      strong: 'rgba(59, 125, 216, 0.3)',
      brand: palette.brand[400],
    },
  },
} as const;

// ============================================================================
// TEXT COLORS - For typography hierarchy
// ============================================================================

export const text = {
  light: {
    primary: '#0F1F33', // Deep navy-black
    secondary: '#5A7290', // Navy-gray
    tertiary: '#8AA3BC', // Light navy-gray
    disabled: '#B8CCDC',
    placeholder: '#8AA3BC',
    inverse: palette.white,
    brand: palette.brand[600], // Deep navy
    link: palette.brand[500],
    linkHover: palette.brand[400],
    success: palette.green[700],
    warning: palette.amber[700],
    error: palette.red[600],
    info: palette.blue[700],
  },

  dark: {
    primary: '#DDE8F2', // Cool white with blue tint
    secondary: '#6F8EA8', // Muted navy-gray
    tertiary: '#445E76', // Darker navy-gray
    disabled: '#2A3D52',
    placeholder: '#445E76',
    inverse: '#0F1F33',
    brand: palette.brand[300], // Lighter navy/sky for dark bg
    link: palette.brand[300],
    linkHover: palette.brand[200],
    success: palette.green[400],
    warning: palette.amber[400],
    error: palette.red[400],
    info: palette.blue[400],
  },
} as const;

// ============================================================================
// CHART COLORS - For data visualization
// ============================================================================

export const chartColors = {
  // Primary palette for charts — Linear-style ordered by visual distinction
  primary: [
    palette.brand[500], // Linear purple
    palette.accent[400], // Teal
    palette.orange[400], // Orange
    palette.blue[400], // Blue
    palette.pink[400], // Pink
    palette.green[500], // Green
    palette.amber[400], // Amber
    palette.red[400], // Red
  ],

  // Sequential palette (for gradients/heatmaps)
  sequential: {
    brand: [
      palette.brand[100],
      palette.brand[200],
      palette.brand[300],
      palette.brand[400],
      palette.brand[500],
      palette.brand[600],
      palette.brand[700],
    ],
    accent: [
      palette.accent[100],
      palette.accent[200],
      palette.accent[300],
      palette.accent[400],
      palette.accent[500],
      palette.accent[600],
      palette.accent[700],
    ],
  },

  // Diverging palette (for comparisons)
  diverging: [
    palette.red[500],
    palette.red[300],
    palette.gray[300],
    palette.green[300],
    palette.green[500],
  ],
} as const;

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type PaletteColor = keyof typeof palette;
export type PaletteShade = 25 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950;
export type SemanticColor = keyof typeof semanticColors;
export type GradientType = keyof typeof gradients;
