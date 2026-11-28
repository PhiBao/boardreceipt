ALTER TABLE rules DROP CONSTRAINT IF EXISTS rules_pkey;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'rules'::regclass AND conname = 'rules_id_version_pkey'
  ) THEN
    ALTER TABLE rules ADD CONSTRAINT rules_id_version_pkey PRIMARY KEY (id, version);
  END IF;
END;
$$;

DROP INDEX IF EXISTS rules_id_version_unique;
CREATE INDEX IF NOT EXISTS rules_source_url_idx ON rules(source_url);

CREATE TABLE IF NOT EXISTS review_tasks (
  id TEXT PRIMARY KEY,
  association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  rule_id TEXT NOT NULL,
  rule_version TEXT NOT NULL,
  previous_hash TEXT NOT NULL,
  observed_hash TEXT NOT NULL,
  source_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  FOREIGN KEY (rule_id, rule_version) REFERENCES rules(id, version) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS review_tasks_change_unique
  ON review_tasks(association_id, rule_id, rule_version, observed_hash);
CREATE INDEX IF NOT EXISTS review_tasks_association_status_idx
  ON review_tasks(association_id, status);
