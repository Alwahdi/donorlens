export type SSOProviderType = 'saml' | 'oidc';
export type SSOProvider = 'oidc' | 'okta' | 'azure_ad' | 'google' | 'saml_generic';

export interface SSOConfiguration {
  id: string;
  organizationId: string;
  provider: SSOProvider;
  providerType: SSOProviderType;
  displayName: string | null;
  clientId: string;
  clientSecret: string;
  clientSecretEncrypted: string | null;
  issuerUrl: string;
  authorizationUrl: string | null;
  tokenUrl: string | null;
  userinfoUrl: string | null;
  redirectUri: string;
  scopes: string;
  metadataUrl: string | null;
  entityId: string | null;
  acsUrl: string | null;
  certificate: string | null;
  autoProvision: boolean;
  allowJitProvisioning: boolean;
  defaultRole: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SSOSession {
  id: string;
  userId: string;
  ssoConfigurationId: string;
  sessionIndex: string | null;
  nameId: string | null;
  attributes: Record<string, any>;
  createdAt: string;
  expiresAt: string;
}

export interface SSOLoginState {
  orgId: string;
  configId: string;
  providerType: SSOProviderType;
  nonce: string;
  iat: number;
  exp: number;
}

export interface SSOCallbackResult {
  email: string;
  name: string | null;
  sub: string;
  emailVerified?: boolean;
  sessionIndex?: string;
  nameId?: string;
  attributes?: Record<string, any>;
}

export interface SSOConfigInput {
  provider: SSOProvider;
  providerType: SSOProviderType;
  displayName?: string;
  clientId: string;
  clientSecret: string;
  issuerUrl: string;
  authorizationUrl?: string;
  tokenUrl?: string;
  userinfoUrl?: string;
  redirectUri: string;
  scopes?: string;
  metadataUrl?: string;
  entityId?: string;
  acsUrl?: string;
  certificate?: string;
  autoProvision?: boolean;
  allowJitProvisioning?: boolean;
  defaultRole?: string;
  enabled?: boolean;
}

export interface SSOTestResult {
  success: boolean;
  message: string;
  details?: Record<string, any>;
}
