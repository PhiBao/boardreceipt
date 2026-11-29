CREATE TABLE IF NOT EXISTS association_controls (
  association_id text PRIMARY KEY REFERENCES associations(id) ON DELETE CASCADE,
  inbox_paused boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE runs
  ADD COLUMN IF NOT EXISTS cancellation_actor text,
  ADD COLUMN IF NOT EXISTS cancellation_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
