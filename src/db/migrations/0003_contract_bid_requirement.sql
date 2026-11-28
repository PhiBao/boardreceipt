ALTER TABLE contracts
  ADD COLUMN IF NOT EXISTS bid_requirement TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS bid_exception_reason TEXT;

ALTER TABLE bids
  ADD COLUMN IF NOT EXISTS source_anchor JSONB NOT NULL DEFAULT '{}'::jsonb;
