/**
 * Auth Types
 *
 * Type-safe interfaces for authentication
 */

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended';

export interface OnboardingSteps {
  orgProfile: boolean;
  nonprofitDetails: boolean;
  address: boolean;
  leadership: boolean;
  reviewSubmit: boolean;
}

export interface User {
  id: string;
  email: string;
  name?: string;
  role?: string;
  organizationId?: string;
  orgSlug?: string;
  emailVerified?: boolean;
  mfaEnabled?: boolean;
  // Org onboarding & verification
  onboardingCompleted?: boolean;
  onboardingSteps?: OnboardingSteps;
  verificationStatus?: VerificationStatus;
  canCollectPayments?: boolean;
  isPlatformAdmin?: boolean;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: 'Bearer';
}

export interface AuthSession {
  user: User;
  tokens: AuthTokens;
}

// Request DTOs
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name?: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface RefreshTokenRequest {
  refreshToken?: string;
}

// Response DTOs
export interface LoginResponse {
  data: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    tokenType: 'Bearer';
    user: User;
  };
}

export interface RegisterResponse {
  data: {
    message?: string;
    requiresConfirmation?: boolean;
    accessToken?: string;
    refreshToken?: string;
    expiresIn?: number;
    tokenType?: 'Bearer';
    user?: User;
  };
}

export interface MeResponse {
  data: User;
}

export interface RefreshResponse {
  data: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    tokenType: 'Bearer';
  };
}

export interface MessageResponse {
  data: {
    message: string;
  };
}
