-- AI-Native Features: Vector embeddings, conversations, AI insights
-- Run: pnpm --filter @dl/api-server db:migrate

-- Enable pgvector extension for embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- AI Conversations (chat history)
CREATE TABLE IF NOT EXISTS ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL DEFAULT 'New Conversation',
  context JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_org ON ai_conversations(organization_id);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user ON ai_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_updated ON ai_conversations(updated_at DESC);

-- AI Messages (conversation messages)
CREATE TABLE IF NOT EXISTS ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  metadata JSONB,
  tokens_used INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation ON ai_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_messages_created ON ai_messages(created_at DESC);

-- Contact Embeddings (for semantic search)
CREATE TABLE IF NOT EXISTS contact_embeddings (
  contact_id UUID PRIMARY KEY REFERENCES contacts(id) ON DELETE CASCADE,
  embedding vector(1536), -- OpenAI text-embedding-3-small
  content_hash VARCHAR(64) NOT NULL, -- SHA-256 of embedded content
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_embeddings_vector ON contact_embeddings
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- Campaign Embeddings (for recommendations)
CREATE TABLE IF NOT EXISTS campaign_embeddings (
  campaign_id UUID PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
  embedding vector(1536),
  content_hash VARCHAR(64) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaign_embeddings_vector ON campaign_embeddings
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- AI Insights (cached AI-generated insights)
CREATE TABLE IF NOT EXISTS ai_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  entity_type VARCHAR(50) NOT NULL, -- 'contact', 'campaign', 'donation'
  entity_id UUID NOT NULL,
  insight_type VARCHAR(100) NOT NULL, -- 'donor_score', 'churn_risk', 'next_donation_prediction'
  insight_data JSONB NOT NULL,
  confidence_score DECIMAL(3, 2), -- 0.00 to 1.00
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_insights_org ON ai_insights(organization_id);
CREATE INDEX IF NOT EXISTS idx_ai_insights_entity ON ai_insights(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_ai_insights_type ON ai_insights(insight_type);
CREATE INDEX IF NOT EXISTS idx_ai_insights_expires ON ai_insights(expires_at) WHERE expires_at IS NOT NULL;

-- AI Usage Tracking (for cost management)
CREATE TABLE IF NOT EXISTS ai_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  operation_type VARCHAR(50) NOT NULL, -- 'completion', 'embedding', 'tool_call'
  model VARCHAR(100) NOT NULL,
  tokens_input INTEGER,
  tokens_output INTEGER,
  tokens_total INTEGER,
  cost_usd DECIMAL(10, 6),
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_org ON ai_usage(organization_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON ai_usage(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_user ON ai_usage(user_id) WHERE user_id IS NOT NULL;

-- Smart Segments (AI-powered contact segments)
CREATE TABLE IF NOT EXISTS smart_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  criteria JSONB NOT NULL, -- AI-interpreted criteria
  ai_generated BOOLEAN DEFAULT FALSE,
  contact_count INTEGER DEFAULT 0,
  last_computed_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_smart_segments_org ON smart_segments(organization_id);

-- Segment Memberships (which contacts are in which segments)
CREATE TABLE IF NOT EXISTS segment_memberships (
  segment_id UUID NOT NULL REFERENCES smart_segments(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  added_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (segment_id, contact_id)
);

CREATE INDEX IF NOT EXISTS idx_segment_memberships_contact ON segment_memberships(contact_id);

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_ai_conversations_updated_at ON ai_conversations;
CREATE TRIGGER update_ai_conversations_updated_at BEFORE UPDATE ON ai_conversations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_smart_segments_updated_at ON smart_segments;
CREATE TRIGGER update_smart_segments_updated_at BEFORE UPDATE ON smart_segments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to update segment contact count
CREATE OR REPLACE FUNCTION update_segment_contact_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE smart_segments
    SET contact_count = contact_count + 1
    WHERE id = NEW.segment_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE smart_segments
    SET contact_count = contact_count - 1
    WHERE id = OLD.segment_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_segment_count_on_membership ON segment_memberships;
CREATE TRIGGER update_segment_count_on_membership
  AFTER INSERT OR DELETE ON segment_memberships
  FOR EACH ROW EXECUTE FUNCTION update_segment_contact_count();
