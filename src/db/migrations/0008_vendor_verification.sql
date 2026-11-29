ALTER TABLE vendors
  ADD COLUMN IF NOT EXISTS last_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS verification_mode text,
  ADD COLUMN IF NOT EXISTS verification_status text;

CREATE INDEX IF NOT EXISTS vendors_verification_freshness_idx
  ON vendors(association_id, last_verified_at);
