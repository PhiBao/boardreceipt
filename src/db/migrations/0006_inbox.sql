CREATE TABLE IF NOT EXISTS inbox_items (
  id text PRIMARY KEY,
  sequence bigserial,
  association_id text NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  run_id text NOT NULL UNIQUE REFERENCES runs(id) ON DELETE CASCADE,
  document_id text REFERENCES documents(id) ON DELETE SET NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  sha256 text NOT NULL,
  storage_key text NOT NULL,
  source_key text UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  claimed_at timestamptz,
  completed_at timestamptz,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (association_id, sha256)
);

CREATE INDEX IF NOT EXISTS inbox_items_association_status_idx
  ON inbox_items(association_id, status, created_at);
CREATE INDEX IF NOT EXISTS inbox_items_run_idx ON inbox_items(run_id);
