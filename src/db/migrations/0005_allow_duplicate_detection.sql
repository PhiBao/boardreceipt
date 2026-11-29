DROP INDEX IF EXISTS invoices_duplicate_key_unique;
CREATE INDEX IF NOT EXISTS invoices_duplicate_key_idx ON invoices(duplicate_key);
