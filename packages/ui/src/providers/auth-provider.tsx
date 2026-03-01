'use client';

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import type {
  AuthUser,
  Organization,
  OrganizationRole,
  Permission,
  LoginCredentials,
  RegisterInput,
} from '@dl/shared';
import { ROLE_PERMISSIONS, STORAGE_KEYS } from '@dl/shared';
// import { useServices } from './api-provider'; // Temporarily disabled

/** Auth state */
interface AuthState {
  user: AuthUser | null;
  organization: Organization | null;
  role: OrganizationRole | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

/** Auth context value */
interface AuthContextValue extends AuthState {
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  switchOrganization: (organizationId: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
  hasAllPermissions: (permissions: Permission[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Auth provider props */
interface AuthProviderProps {
  children: ReactNode;
  /** Callback when auth state changes */
  onAuthChange?: (user: AuthUser | null) => void;
  /** Callback when auth error occurs (e.g., redirect to login) */
  onAuthError?: () => void;
  /** Enable mock mode - bypasses real API calls */
  mockMode?: boolean;
}

/** Mock user for development */
const MOCK_USER: AuthUser = {
  id: 'mock-user-001',
  email: 'demo@example.com',
  name: 'Demo User',
  email_verified: true,
};

/** Mock organization for development */
const MOCK_ORGANIZATION: Organization = {
  id: 'mock-org-001',
  name: 'Demo Organization',
  slug: 'demo-org',
  email: null,
  phone: null,
  website: null,
  logo_url: null,
  settings: {},
  created_at: new Date(),
  updated_at: new Date(),
};

/**
 * Storage utilities for non-token auth state
 *
 * Authentication tokens are stored in httpOnly cookies set by the backend.
 * This storage only handles organization context and impersonation state.
 */
const tokenStorage = {
  getOrganizationId: (): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEYS.ORGANIZATION_ID);
  },
  setOrganizationId: (id: string): void => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.ORGANIZATION_ID, id);
  },
  getImpersonatedBy: (): { adminId: string; adminEmail: string } | null => {
    if (typeof window === 'undefined') return null;
    const value = localStorage.getItem(STORAGE_KEYS.IMPERSONATED_BY);
    if (!value) return null;
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  },
  setImpersonatedBy: (value: { adminId: string; adminEmail: string }): void => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.IMPERSONATED_BY, JSON.stringify(value));
  },
  clearImpersonation: (): void => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEYS.IMPERSONATED_BY);
  },
  clear: (): void => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEYS.ORGANIZATION_ID);
    localStorage.removeItem(STORAGE_KEYS.IMPERSONATED_BY);
  },
};

// Stub services for when API provider is not available
const stubAuthService = {
  getCurrentUser: async () => ({ data: null }),
  login: async (_credentials: any) => {},
  register: async (_input: any) => {},
  logout: async () => {},
};

const stubOrganizationsService = {
  getCurrentOrganization: async () => ({ data: null }),
  getCurrentMembership: async () => ({ data: { role: 'member' as const } }),
};

/**
 * Auth Provider - Manages authentication state and provides auth methods
 */
export function AuthProvider({
  children,
  onAuthChange,
  onAuthError: _onAuthError,
  mockMode = false,
}: AuthProviderProps) {
  // Use stub services for now (will be replaced with real services when API provider is available)
  const { auth, organizations } = {
    auth: stubAuthService,
    organizations: stubOrganizationsService,
  };

  // Store services in refs to avoid recreating loadUser on every render
  const authRef = useRef(auth);
  const organizationsRef = useRef(organizations);
  const onAuthChangeRef = useRef(onAuthChange);

  // Keep refs up to date
  authRef.current = auth;
  organizationsRef.current = organizations;
  onAuthChangeRef.current = onAuthChange;

  // Prevent concurrent calls to loadUser (important for React 18 Strict Mode and fast re-renders)
  const isLoadingRef = useRef(false);
  const hasLoadedRef = useRef(false);

  const [state, setState] = useState<AuthState>({
    user: mockMode ? MOCK_USER : null,
    organization: mockMode ? MOCK_ORGANIZATION : null,
    role: mockMode ? 'owner' : null,
    isLoading: !mockMode,
    isAuthenticated: mockMode,
  });

  /**
   * Load current user and organization
   * Cookies are sent automatically with credentials: 'include'
   *
   * NOTE: This callback has an empty dependency array intentionally.
   * It uses refs to access the latest services to avoid being recreated,
   * which prevents the useEffect from triggering infinite loops.
   */
  const loadUser = useCallback(async (force = false) => {
    // Prevent concurrent or duplicate calls
    if (isLoadingRef.current) {
      return;
    }

    // Skip if already loaded once (unless forced)
    if (hasLoadedRef.current && !force) {
      return;
    }

    isLoadingRef.current = true;

    try {
      const { data: user } = await authRef.current.getCurrentUser();

      // Load organization if we have one selected
      const orgId = tokenStorage.getOrganizationId();
      let organization: Organization | null = null;
      let role: OrganizationRole | null = null;

      if (orgId) {
        try {
          const { data: org } = await organizationsRef.current.getCurrentOrganization();
          const { data: membership } = await organizationsRef.current.getCurrentMembership();
          organization = org;
          role = membership.role;
        } catch {
          // Organization not found or no access, clear it
          tokenStorage.setOrganizationId('');
        }
      }

      setState({
        user,
        organization,
        role,
        isLoading: false,
        isAuthenticated: true,
      });

      hasLoadedRef.current = true;
      onAuthChangeRef.current?.(user);
    } catch {
      // Not authenticated or token invalid
      tokenStorage.clear();
      setState({
        user: null,
        organization: null,
        role: null,
        isLoading: false,
        isAuthenticated: false,
      });
      hasLoadedRef.current = true;
    } finally {
      isLoadingRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Login with credentials
   */
  const login = useCallback(
    async (credentials: LoginCredentials) => {
      // Mock mode - instant login
      if (mockMode) {
        setState({
          user: MOCK_USER,
          organization: MOCK_ORGANIZATION,
          role: 'owner',
          isLoading: false,
          isAuthenticated: true,
        });
        onAuthChange?.(MOCK_USER);
        return;
      }

      setState((prev) => ({ ...prev, isLoading: true }));

      try {
        // Login - backend sets httpOnly cookies
        await auth.login(credentials);

        // Load user data now that we're authenticated (force reload)
        await loadUser(true);
      } catch (error) {
        setState((prev) => ({ ...prev, isLoading: false }));
        throw error;
      }
    },
    [auth, loadUser, mockMode, onAuthChange]
  );

  /**
   * Register new user
   */
  const register = useCallback(
    async (input: RegisterInput) => {
      // Mock mode - instant registration
      if (mockMode) {
        const mockUser = {
          ...MOCK_USER,
          email: input.email,
          name: input.name || input.email.split('@')[0],
        };
        setState({
          user: mockUser,
          organization: MOCK_ORGANIZATION,
          role: 'owner',
          isLoading: false,
          isAuthenticated: true,
        });
        onAuthChange?.(mockUser);
        return;
      }

      setState((prev) => ({ ...prev, isLoading: true }));

      try {
        // Register - backend sets httpOnly cookies
        await auth.register(input);

        // Load user data now that we're authenticated (force reload)
        await loadUser(true);
      } catch (error) {
        setState((prev) => ({ ...prev, isLoading: false }));
        throw error;
      }
    },
    [auth, loadUser, mockMode, onAuthChange]
  );

  /**
   * Logout
   */
  const logout = useCallback(async () => {
    try {
      await auth.logout();
    } catch {
      // Ignore logout errors
    } finally {
      tokenStorage.clear();
      // Reset the loaded flag so next login will trigger a fresh load
      hasLoadedRef.current = false;
      setState({
        user: null,
        organization: null,
        role: null,
        isLoading: false,
        isAuthenticated: false,
      });
      onAuthChange?.(null);
    }
  }, [auth, onAuthChange]);

  /**
   * Switch to a different organization
   */
  const switchOrganization = useCallback(
    async (organizationId: string) => {
      tokenStorage.setOrganizationId(organizationId);
      await loadUser(true);
    },
    [loadUser]
  );

  /**
   * Refresh user data (forces a reload even if already loaded)
   */
  const refreshUser = useCallback(async () => {
    await loadUser(true);
  }, [loadUser]);

  /**
   * Check if user has a specific permission
   */
  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      if (!state.role) return false;
      const permissions = ROLE_PERMISSIONS[state.role];
      return permissions.includes(permission);
    },
    [state.role]
  );

  /**
   * Check if user has any of the specified permissions
   */
  const hasAnyPermission = useCallback(
    (permissions: Permission[]): boolean => {
      return permissions.some((p) => hasPermission(p));
    },
    [hasPermission]
  );

  /**
   * Check if user has all of the specified permissions
   */
  const hasAllPermissions = useCallback(
    (permissions: Permission[]): boolean => {
      return permissions.every((p) => hasPermission(p));
    },
    [hasPermission]
  );

  // Load user on mount (skip in mock mode - already set)
  // loadUser is now stable (empty deps) so this only runs once on mount
  useEffect(() => {
    if (!mockMode) {
      loadUser();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mockMode]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      login,
      register,
      logout,
      switchOrganization,
      refreshUser,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
    }),
    [
      state,
      login,
      register,
      logout,
      switchOrganization,
      refreshUser,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Hook to access auth state and methods
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

/**
 * Hook to check if user is authenticated
 */
export function useIsAuthenticated(): boolean {
  return useAuth().isAuthenticated;
}

/**
 * Hook to get current user
 */
export function useUser(): AuthUser | null {
  return useAuth().user;
}

/**
 * Hook to get current organization
 */
export function useOrganization(): Organization | null {
  return useAuth().organization;
}

/**
 * Hook to check permissions
 */
export function usePermission(permission: Permission): boolean {
  return useAuth().hasPermission(permission);
}

/** Export token storage for API client configuration */
export { tokenStorage };
