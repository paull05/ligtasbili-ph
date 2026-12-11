-- LigtasBili PH — Privacy-By-Design Scam Risk & Evidence Dossier Schema (PostgreSQL 16)
-- RA 10173 (Data Privacy) & RA 12010 (AFASA) Aligned — Zero Raw Accused PII Stored Publicly

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(64) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  role VARCHAR(24) NOT NULL CHECK (role IN ('ADMIN', 'MODERATOR')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Privacy-preserving identifier registry (strictly HMAC-SHA256 hashed + masked preview)
CREATE TABLE IF NOT EXISTS risk_identifiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier_hash CHAR(64) NOT NULL UNIQUE,
  identifier_type VARCHAR(24) NOT NULL CHECK (identifier_type IN ('MOBILE_EWALLET', 'BANK_ACCOUNT', 'SHOP_URL')),
  masked_preview VARCHAR(80) NOT NULL,
  verified_report_count INT NOT NULL DEFAULT 0 CHECK (verified_report_count >= 0),
  distinct_reporter_count INT NOT NULL DEFAULT 0 CHECK (distinct_reporter_count >= 0),
  risk_score INT NOT NULL DEFAULT 0 CHECK (risk_score BETWEEN 0 AND 100),
  risk_level VARCHAR(20) NOT NULL DEFAULT 'NO_REPORTS' CHECK (risk_level IN ('NO_REPORTS', 'CAUTION', 'HIGH_RISK')),
  under_appeal BOOLEAN NOT NULL DEFAULT FALSE,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_risk_identifiers_hash ON risk_identifiers(identifier_hash);
CREATE INDEX IF NOT EXISTS idx_risk_identifiers_level ON risk_identifiers(risk_level);

CREATE TABLE IF NOT EXISTS scam_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_code VARCHAR(40) NOT NULL UNIQUE,
  identifier_id UUID NOT NULL REFERENCES risk_identifiers(id),
  modus_type VARCHAR(40) NOT NULL CHECK (modus_type IN (
    'ONLINE_SELLING_NON_DELIVERY',
    'FAKE_PAYMENT_RECEIPT',
    'DELIVERY_RIDER_SWITCH',
    'HIJACKED_PAGE_IMPERSONATION',
    'TASK_OR_INVESTMENT_SCAM',
    'OTHER_DIGITAL_FRAUD'
  )),
  platform VARCHAR(60) NOT NULL,
  payment_channel VARCHAR(60) NOT NULL,
  transaction_ref_masked VARCHAR(80),
  amount_lost_php NUMERIC(12, 2) NOT NULL CHECK (amount_lost_php >= 0),
  incident_date DATE NOT NULL,
  incident_summary TEXT NOT NULL,
  timeline_notes TEXT,
  reporter_alias VARCHAR(80) NOT NULL DEFAULT 'Anonymous Citizen',
  reporter_fingerprint_hash CHAR(64) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'REJECTED', 'RESOLVED_REMOVED')),
  moderation_note TEXT,
  moderated_by UUID REFERENCES users(id),
  moderated_at TIMESTAMPTZ,
  dossier_token_hash CHAR(64) NOT NULL UNIQUE,
  dossier_sha256_hash CHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_scam_reports_identifier ON scam_reports(identifier_id, status);
CREATE INDEX IF NOT EXISTS idx_scam_reports_status ON scam_reports(status, created_at DESC);

CREATE TABLE IF NOT EXISTS evidence_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES scam_reports(id) ON DELETE CASCADE,
  file_key VARCHAR(255) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  evidence_type VARCHAR(32) NOT NULL CHECK (evidence_type IN ('PAYMENT_RECEIPT', 'CHAT_LOG', 'WAYBILL_DELIVERY', 'PROFILE_SCREENSHOT', 'OTHER')),
  mime_type VARCHAR(80) NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  sha256_hash CHAR(64) NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_evidence_report ON evidence_files(report_id);

CREATE TABLE IF NOT EXISTS dispute_appeals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appeal_code VARCHAR(40) NOT NULL UNIQUE,
  identifier_id UUID NOT NULL REFERENCES risk_identifiers(id),
  claimant_contact_masked VARCHAR(100) NOT NULL,
  explanation TEXT NOT NULL,
  proof_file_key VARCHAR(255),
  proof_sha256_hash CHAR(64),
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'UPHELD_CLEARED', 'DENIED')),
  resolution_note TEXT,
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_appeals_status ON dispute_appeals(status, created_at DESC);

-- Privacy-safe lookup analytics (stores ONLY hash + risk tier, zero raw numbers)
CREATE TABLE IF NOT EXISTS lookup_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier_hash CHAR(64) NOT NULL,
  identifier_type VARCHAR(24) NOT NULL,
  result_risk_level VARCHAR(20) NOT NULL,
  looked_up_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id),
  actor_email VARCHAR(255),
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
