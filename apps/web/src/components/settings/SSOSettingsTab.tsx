'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
  Shield,
  Copy,
  ExternalLink,
  Loader2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  TestTube,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Badge } from '@dl/ui/components/ui/badge';
import { Switch } from '@dl/ui/components/ui/switch';
import { Separator } from '@dl/ui/components/ui/separator';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@dl/ui/components/ui/alert-dialog';
import { useSSOConfigQuery, useSSOMutations } from '@dl/api';
import type { SSOConfigInput } from '@dl/api';

const OIDC_PROVIDERS = [
  { value: 'oidc', label: 'Generic OIDC' },
  { value: 'okta', label: 'Okta' },
  { value: 'azure_ad', label: 'Azure AD (Entra ID)' },
  { value: 'google', label: 'Google Workspace' },
] as const;

const PROVIDER_DEFAULTS: Record<
  string,
  { authorizationUrl?: string; tokenUrl?: string; userinfoUrl?: string }
> = {
  okta: {},
  azure_ad: {
    authorizationUrl: 'https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token',
    userinfoUrl: 'https://graph.microsoft.com/oidc/userinfo',
  },
  google: {
    authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    userinfoUrl: 'https://openidconnect.googleapis.com/v1/userinfo',
  },
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export function SSOSettingsTab() {
  const { data: config, isLoading } = useSSOConfigQuery();
  const { save, remove, testConnection } = useSSOMutations();

  const [providerType, setProviderType] = useState<'oidc' | 'saml'>('oidc');
  const [provider, setProvider] = useState<SSOConfigInput['provider']>('oidc');
  const [displayName, setDisplayName] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [issuerUrl, setIssuerUrl] = useState('');
  const [authorizationUrl, setAuthorizationUrl] = useState('');
  const [tokenUrl, setTokenUrl] = useState('');
  const [userinfoUrl, setUserinfoUrl] = useState('');
  const [scopes, setScopes] = useState('openid email profile');
  const [metadataUrl, setMetadataUrl] = useState('');
  const [entityId, setEntityId] = useState('');
  const [certificate, setCertificate] = useState('');
  const [autoProvision, setAutoProvision] = useState(true);
  const [allowJitProvisioning, setAllowJitProvisioning] = useState(true);
  const [defaultRole, setDefaultRole] = useState('member');
  const [enabled, setEnabled] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const redirectUri = `${API_BASE_URL}/api/sso/callback`;
  const acsUrl = `${API_BASE_URL}/api/sso/saml/acs`;
  const spEntityId = `${API_BASE_URL}/api/sso/saml/metadata`;

  useEffect(() => {
    if (config) {
      setProviderType(config.providerType || 'oidc');
      setProvider(config.provider);
      setDisplayName(config.displayName ?? '');
      setClientId(config.clientId);
      setClientSecret('');
      setIssuerUrl(config.issuerUrl);
      setAuthorizationUrl(config.authorizationUrl ?? '');
      setTokenUrl(config.tokenUrl ?? '');
      setUserinfoUrl(config.userinfoUrl ?? '');
      setScopes(config.scopes);
      setMetadataUrl(config.metadataUrl ?? '');
      setEntityId(config.entityId ?? '');
      setCertificate(config.certificate ?? '');
      setAutoProvision(config.autoProvision);
      setAllowJitProvisioning(config.allowJitProvisioning ?? true);
      setDefaultRole(config.defaultRole);
      setEnabled(config.enabled);
    }
  }, [config]);

  const handleProviderChange = (value: SSOConfigInput['provider']) => {
    setProvider(value);
    const defaults = PROVIDER_DEFAULTS[value];
    if (defaults) {
      if (defaults.authorizationUrl) setAuthorizationUrl(defaults.authorizationUrl);
      if (defaults.tokenUrl) setTokenUrl(defaults.tokenUrl);
      if (defaults.userinfoUrl) setUserinfoUrl(defaults.userinfoUrl);
    }
  };

  const handleSave = async () => {
    if (providerType === 'oidc' && (!clientId || !issuerUrl)) {
      toast.error('Client ID and Issuer URL are required');
      return;
    }

    if (providerType === 'saml' && !issuerUrl && !metadataUrl) {
      toast.error('SSO URL or Metadata URL is required for SAML');
      return;
    }

    if (config && !clientSecret && providerType === 'oidc') {
      toast.error('Please re-enter the Client Secret to save changes');
      return;
    }

    try {
      await save.mutateAsync({
        provider: providerType === 'saml' ? 'saml_generic' : provider,
        providerType,
        displayName: displayName || undefined,
        clientId: clientId || 'saml',
        clientSecret: clientSecret || 'saml',
        issuerUrl: issuerUrl || metadataUrl || '',
        authorizationUrl: authorizationUrl || undefined,
        tokenUrl: tokenUrl || undefined,
        userinfoUrl: userinfoUrl || undefined,
        redirectUri: providerType === 'saml' ? acsUrl : redirectUri,
        scopes,
        metadataUrl: metadataUrl || undefined,
        entityId: entityId || undefined,
        acsUrl: acsUrl || undefined,
        certificate: certificate || undefined,
        autoProvision,
        allowJitProvisioning,
        defaultRole,
        enabled,
      });
      toast.success('SSO configuration saved');
    } catch {
      toast.error('Failed to save SSO configuration');
    }
  };

  const handleDelete = async () => {
    try {
      await remove.mutateAsync(config?.id);
      setProviderType('oidc');
      setProvider('oidc');
      setDisplayName('');
      setClientId('');
      setClientSecret('');
      setIssuerUrl('');
      setAuthorizationUrl('');
      setTokenUrl('');
      setUserinfoUrl('');
      setScopes('openid email profile');
      setMetadataUrl('');
      setEntityId('');
      setCertificate('');
      setAutoProvision(true);
      setAllowJitProvisioning(true);
      setDefaultRole('member');
      setEnabled(false);
      toast.success('SSO configuration removed');
    } catch {
      toast.error('Failed to remove SSO configuration');
    }
  };

  const handleTestConnection = async () => {
    if (!config?.id) {
      toast.error('Save configuration first before testing');
      return;
    }
    try {
      const result = await testConnection.mutateAsync(config.id);
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error('Connection test failed');
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Single Sign-On (SSO)</h3>
          <p className="text-sm text-muted-foreground">
            Configure SSO for your organization using SAML 2.0 or OpenID Connect. Supports Okta,
            Azure AD, Google Workspace, and custom providers.
          </p>
        </div>
        {config && (
          <Badge variant={config.enabled ? 'default' : 'secondary'}>
            {config.enabled ? (
              <>
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Active
              </>
            ) : (
              <>
                <AlertCircle className="h-3 w-3 mr-1" />
                Disabled
              </>
            )}
          </Badge>
        )}
      </div>

      <Separator />

      {/* Protocol Selection */}
      <Tabs value={providerType} onValueChange={(v) => setProviderType(v as 'oidc' | 'saml')}>
        <TabsList>
          <TabsTrigger value="oidc">OpenID Connect</TabsTrigger>
          <TabsTrigger value="saml">SAML 2.0</TabsTrigger>
        </TabsList>

        {/* OIDC Configuration */}
        <TabsContent value="oidc" className="space-y-4 pt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Identity Provider</Label>
              <Select value={provider} onValueChange={handleProviderChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OIDC_PROVIDERS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Display Name (optional)</Label>
              <Input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Company SSO"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Issuer URL</Label>
            <Input
              value={issuerUrl}
              onChange={(e) => setIssuerUrl(e.target.value)}
              placeholder={
                provider === 'okta'
                  ? 'https://your-domain.okta.com'
                  : provider === 'azure_ad'
                    ? 'https://login.microsoftonline.com/{tenant-id}/v2.0'
                    : provider === 'google'
                      ? 'https://accounts.google.com'
                      : 'https://your-idp.example.com'
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Client ID</Label>
              <Input
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="OIDC Client ID"
              />
            </div>
            <div className="space-y-2">
              <Label>Client Secret</Label>
              <Input
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder={config ? 'Re-enter to update' : 'OIDC Client Secret'}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Redirect URI (Callback URL)</Label>
            <div className="flex gap-2">
              <Input value={redirectUri} readOnly className="bg-muted" />
              <Button
                variant="outline"
                size="icon"
                onClick={() => copyToClipboard(redirectUri, 'Redirect URI')}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Add this URL to your identity provider's allowed redirect URIs.
            </p>
          </div>

          <div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-muted-foreground"
            >
              {showAdvanced ? 'Hide' : 'Show'} Advanced Settings
            </Button>

            {showAdvanced && (
              <div className="mt-4 space-y-4 border rounded-lg p-4 bg-muted/30">
                <div className="space-y-2">
                  <Label>Authorization URL (optional)</Label>
                  <Input
                    value={authorizationUrl}
                    onChange={(e) => setAuthorizationUrl(e.target.value)}
                    placeholder="Auto-discovered from issuer"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Token URL (optional)</Label>
                  <Input
                    value={tokenUrl}
                    onChange={(e) => setTokenUrl(e.target.value)}
                    placeholder="Auto-discovered from issuer"
                  />
                </div>
                <div className="space-y-2">
                  <Label>UserInfo URL (optional)</Label>
                  <Input
                    value={userinfoUrl}
                    onChange={(e) => setUserinfoUrl(e.target.value)}
                    placeholder="Auto-discovered from issuer"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Scopes</Label>
                  <Input
                    value={scopes}
                    onChange={(e) => setScopes(e.target.value)}
                    placeholder="openid email profile"
                  />
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        {/* SAML Configuration */}
        <TabsContent value="saml" className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Display Name</Label>
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Corporate SAML"
            />
          </div>

          <div className="space-y-2">
            <Label>IdP SSO URL (Login URL)</Label>
            <Input
              value={issuerUrl}
              onChange={(e) => setIssuerUrl(e.target.value)}
              placeholder="https://your-idp.example.com/sso/saml"
            />
          </div>

          <div className="space-y-2">
            <Label>IdP Metadata URL (optional)</Label>
            <Input
              value={metadataUrl}
              onChange={(e) => setMetadataUrl(e.target.value)}
              placeholder="https://your-idp.example.com/metadata"
            />
            <p className="text-xs text-muted-foreground">
              If provided, certificates and endpoints will be auto-discovered.
            </p>
          </div>

          <div className="space-y-2">
            <Label>IdP Entity ID</Label>
            <Input
              value={entityId}
              onChange={(e) => setEntityId(e.target.value)}
              placeholder="https://your-idp.example.com"
            />
          </div>

          <div className="space-y-2">
            <Label>IdP Certificate (X.509, PEM format)</Label>
            <Textarea
              value={certificate}
              onChange={(e) => setCertificate(e.target.value)}
              placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
              rows={4}
              className="font-mono text-xs"
            />
          </div>

          <Separator />

          <h4 className="text-sm font-medium">Service Provider (SP) Details</h4>
          <p className="text-xs text-muted-foreground">
            Enter these values in your identity provider's SAML application configuration.
          </p>

          <div className="space-y-3">
            <div className="space-y-2">
              <Label>SP Entity ID / Audience URI</Label>
              <div className="flex gap-2">
                <Input value={spEntityId} readOnly className="bg-muted" />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyToClipboard(spEntityId, 'SP Entity ID')}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>ACS URL (Assertion Consumer Service)</Label>
              <div className="flex gap-2">
                <Input value={acsUrl} readOnly className="bg-muted" />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyToClipboard(acsUrl, 'ACS URL')}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>SP Metadata URL</Label>
              <div className="flex gap-2">
                <Input
                  value={`${API_BASE_URL}/api/sso/saml/metadata`}
                  readOnly
                  className="bg-muted"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    copyToClipboard(`${API_BASE_URL}/api/sso/saml/metadata`, 'SP Metadata URL')
                  }
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <Separator />

      {/* Provisioning Settings */}
      <div className="space-y-4">
        <h4 className="text-sm font-medium">User Provisioning</h4>

        <div className="flex items-center justify-between">
          <div>
            <Label>Auto-provision users</Label>
            <p className="text-xs text-muted-foreground">
              Automatically create accounts for new users who sign in via SSO.
            </p>
          </div>
          <Switch checked={autoProvision} onCheckedChange={setAutoProvision} />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <Label>Just-in-time (JIT) provisioning</Label>
            <p className="text-xs text-muted-foreground">
              Create org membership on first SSO login for existing users.
            </p>
          </div>
          <Switch checked={allowJitProvisioning} onCheckedChange={setAllowJitProvisioning} />
        </div>

        <div className="space-y-2">
          <Label>Default role for new SSO users</Label>
          <Select value={defaultRole} onValueChange={setDefaultRole}>
            <SelectTrigger className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="member">Member</SelectItem>
              <SelectItem value="viewer">Viewer</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Separator />

      {/* Enable/Disable Toggle */}
      <div className="flex items-center justify-between rounded-lg border p-4">
        <div>
          <Label className="text-base">Enable SSO</Label>
          <p className="text-sm text-muted-foreground">
            When enabled, users can sign in via your identity provider.
          </p>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {/* SSO Login URL */}
      {config?.loginUrl && config.enabled && (
        <div className="rounded-lg border border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/20 p-4 space-y-2">
          <Label className="text-sm font-medium">SSO Login URL</Label>
          <p className="text-xs text-muted-foreground">
            Share this URL with your team members to sign in via SSO.
          </p>
          <div className="flex gap-2">
            <Input value={config.loginUrl} readOnly className="bg-white dark:bg-background" />
            <Button
              variant="outline"
              size="icon"
              onClick={() => copyToClipboard(config.loginUrl!, 'SSO Login URL')}
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => window.open(config.loginUrl!, '_blank')}
            >
              <ExternalLink className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex items-center justify-between pt-2">
        <div className="flex gap-2">
          {config && (
            <>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm" disabled={remove.isPending}>
                    <Trash2 className="h-4 w-4 mr-1.5" />
                    Remove SSO
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove SSO Configuration</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will disable SSO for your organization. Users will need to use
                      email/password to sign in. This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete}>Remove</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <Button
                variant="outline"
                size="sm"
                onClick={handleTestConnection}
                disabled={testConnection.isPending}
              >
                {testConnection.isPending ? (
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                ) : (
                  <TestTube className="h-4 w-4 mr-1.5" />
                )}
                Test Connection
              </Button>
            </>
          )}
        </div>

        <Button onClick={handleSave} disabled={save.isPending}>
          {save.isPending && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
          {config ? 'Update Configuration' : 'Save Configuration'}
        </Button>
      </div>
    </div>
  );
}
