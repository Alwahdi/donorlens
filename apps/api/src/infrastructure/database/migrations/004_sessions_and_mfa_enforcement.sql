-- =====================================================
-- Migration 004: Sessions and MFA Enforcement Tables
-- =====================================================

-- User sessions table (renamed to avoid conflict with Supabase auth.sessions)
CREATE TABLE IF NOT EXISTS user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  device_fingerprint TEXT,
  device_name TEXT,
  ip_address TEXT,
  location TEXT,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(token);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);

-- MFA enforcement audit table
CREATE TABLE IF NOT EXISTS mfa_enforcement_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action VARCHAR(50) NOT NULL, -- enforced, grace_granted, grace_extended, exempted, disabled
  reason TEXT NOT NULL,
  performed_by UUID REFERENCES users(id), -- Admin who performed the action
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mfa_enforcement_audit_user_id ON mfa_enforcement_audit(user_id);
CREATE INDEX IF NOT EXISTS idx_mfa_enforcement_audit_action ON mfa_enforcement_audit(action);
CREATE INDEX IF NOT EXISTS idx_mfa_enforcement_audit_created_at ON mfa_enforcement_audit(created_at);
